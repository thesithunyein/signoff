//! Signoff: USDC escrow where an AI verifier attests to delivered work,
//! a dispute window lets the client stop a bad verdict, and the program
//! (not the operator) holds the money.
//!
//! State machine:
//!   Funded --attest(pass)--> Approved --(window passes) release--> Released
//!   Funded --attest(fail)--> Funded (student can resubmit)
//!   Approved --dispute (client, inside window)--> Disputed --resolve (arbiter)--> Released | Refunded
//!   Funded --refund (client, after deadline)--> Refunded
//!
//! Nobody (not the operator, not the verifier) can send funds anywhere except
//! the named freelancer or back to the client.

use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{
    self, CloseAccount, Mint, TokenAccount, TokenInterface, TransferChecked,
};

// Replaced by `anchor keys sync` after the first `anchor build`.
declare_id!("8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB");

/// Upper bound on the dispute window so a typo can't lock funds for years.
pub const MAX_DISPUTE_WINDOW_SECS: i64 = 30 * 24 * 60 * 60;

#[program]
pub mod signoff {
    use super::*;

    pub fn create_escrow(
        ctx: Context<CreateEscrow>,
        escrow_id: u64,
        amount: u64,
        criteria_hash: [u8; 32],
        deadline: i64,
        dispute_window: i64,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(amount > 0, SignoffError::InvalidAmount);
        require!(deadline > now, SignoffError::InvalidDeadline);
        require!(
            dispute_window > 0 && dispute_window <= MAX_DISPUTE_WINDOW_SECS,
            SignoffError::InvalidDisputeWindow
        );
        require_keys_neq!(
            ctx.accounts.freelancer.key(),
            ctx.accounts.client.key(),
            SignoffError::InvalidParty
        );

        let escrow = &mut ctx.accounts.escrow;
        escrow.client = ctx.accounts.client.key();
        escrow.freelancer = ctx.accounts.freelancer.key();
        escrow.verifier = ctx.accounts.verifier.key();
        escrow.arbiter = ctx.accounts.arbiter.key();
        escrow.mint = ctx.accounts.mint.key();
        escrow.amount = amount;
        escrow.escrow_id = escrow_id;
        escrow.criteria_hash = criteria_hash;
        escrow.evidence_hash = [0u8; 32];
        escrow.report_hash = [0u8; 32];
        escrow.status = Status::Funded;
        escrow.attempts = 0;
        escrow.created_at = now;
        escrow.deadline = deadline;
        escrow.dispute_window = dispute_window;
        escrow.release_at = 0;
        escrow.bump = ctx.bumps.escrow;

        token_interface::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                TransferChecked {
                    from: ctx.accounts.client_token.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.client.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;

        emit!(EscrowCreated {
            escrow: escrow.key(),
            client: escrow.client,
            freelancer: escrow.freelancer,
            amount,
            criteria_hash,
            deadline,
        });
        Ok(())
    }

    /// Verifier records the AI verdict. A pass starts the dispute window; it
    /// does not move money.
    pub fn attest(
        ctx: Context<Attest>,
        evidence_hash: [u8; 32],
        report_hash: [u8; 32],
        passed: bool,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let escrow = &mut ctx.accounts.escrow;
        require!(escrow.status == Status::Funded, SignoffError::InvalidStatus);
        require!(now < escrow.deadline, SignoffError::DeadlinePassed);

        escrow.evidence_hash = evidence_hash;
        escrow.report_hash = report_hash;
        escrow.attempts = escrow
            .attempts
            .checked_add(1)
            .ok_or(SignoffError::Overflow)?;

        if passed {
            escrow.status = Status::Approved;
            escrow.release_at = now
                .checked_add(escrow.dispute_window)
                .ok_or(SignoffError::Overflow)?;
        }

        emit!(Attested {
            escrow: escrow.key(),
            passed,
            evidence_hash,
            report_hash,
            attempt: escrow.attempts,
            release_at: escrow.release_at,
        });
        Ok(())
    }

    /// Client stops an approval during the dispute window.
    pub fn dispute(ctx: Context<Dispute>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let escrow = &mut ctx.accounts.escrow;
        require!(escrow.status == Status::Approved, SignoffError::InvalidStatus);
        require!(now < escrow.release_at, SignoffError::WindowClosed);
        escrow.status = Status::Disputed;
        emit!(Disputed { escrow: escrow.key() });
        Ok(())
    }

    /// Anyone can crank the payout once the window has passed undisputed.
    pub fn release(ctx: Context<Release>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            ctx.accounts.escrow.status == Status::Approved,
            SignoffError::InvalidStatus
        );
        require!(
            now >= ctx.accounts.escrow.release_at,
            SignoffError::WindowOpen
        );

        let paid = payout_and_close(
            &ctx.accounts.escrow,
            &ctx.accounts.vault,
            &ctx.accounts.freelancer_token,
            &ctx.accounts.mint,
            ctx.accounts.client.to_account_info(),
            &ctx.accounts.token_program,
        )?;
        let escrow = &mut ctx.accounts.escrow;
        escrow.status = Status::Released;
        emit!(Settled {
            escrow: escrow.key(),
            to_freelancer: true,
            amount: paid,
        });
        Ok(())
    }

    /// Arbiter settles a disputed escrow either way.
    pub fn resolve(ctx: Context<Resolve>, pay_freelancer: bool) -> Result<()> {
        require!(
            ctx.accounts.escrow.status == Status::Disputed,
            SignoffError::InvalidStatus
        );
        let destination = if pay_freelancer {
            &ctx.accounts.freelancer_token
        } else {
            &ctx.accounts.client_token
        };
        let paid = payout_and_close(
            &ctx.accounts.escrow,
            &ctx.accounts.vault,
            destination,
            &ctx.accounts.mint,
            ctx.accounts.client.to_account_info(),
            &ctx.accounts.token_program,
        )?;
        let escrow = &mut ctx.accounts.escrow;
        escrow.status = if pay_freelancer {
            Status::Released
        } else {
            Status::Refunded
        };
        emit!(Settled {
            escrow: escrow.key(),
            to_freelancer: pay_freelancer,
            amount: paid,
        });
        Ok(())
    }

    /// Client takes the money back if nothing was approved before the deadline.
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            ctx.accounts.escrow.status == Status::Funded,
            SignoffError::InvalidStatus
        );
        require!(
            now >= ctx.accounts.escrow.deadline,
            SignoffError::DeadlineNotReached
        );
        let paid = payout_and_close(
            &ctx.accounts.escrow,
            &ctx.accounts.vault,
            &ctx.accounts.client_token,
            &ctx.accounts.mint,
            ctx.accounts.client.to_account_info(),
            &ctx.accounts.token_program,
        )?;
        let escrow = &mut ctx.accounts.escrow;
        escrow.status = Status::Refunded;
        emit!(Settled {
            escrow: escrow.key(),
            to_freelancer: false,
            amount: paid,
        });
        Ok(())
    }
}

/// Moves the whole vault balance to `to`, then closes the vault and returns
/// its rent to the client (who paid for it). Signs as the escrow PDA.
fn payout_and_close<'info>(
    escrow: &Account<'info, Escrow>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    to: &InterfaceAccount<'info, TokenAccount>,
    mint: &InterfaceAccount<'info, Mint>,
    rent_destination: AccountInfo<'info>,
    token_program: &Interface<'info, TokenInterface>,
) -> Result<u64> {
    let client_key = escrow.client;
    let id_bytes = escrow.escrow_id.to_le_bytes();
    let bump = [escrow.bump];
    let seeds: &[&[u8]] = &[b"escrow", client_key.as_ref(), &id_bytes, &bump];
    let signer = &[seeds];

    let amount = vault.amount;
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            token_program.to_account_info(),
            TransferChecked {
                from: vault.to_account_info(),
                mint: mint.to_account_info(),
                to: to.to_account_info(),
                authority: escrow.to_account_info(),
            },
            signer,
        ),
        amount,
        mint.decimals,
    )?;

    token_interface::close_account(CpiContext::new_with_signer(
        token_program.to_account_info(),
        CloseAccount {
            account: vault.to_account_info(),
            destination: rent_destination,
            authority: escrow.to_account_info(),
        },
        signer,
    ))?;
    Ok(amount)
}

// ---------------------------------------------------------------- accounts

#[derive(Accounts)]
#[instruction(escrow_id: u64)]
pub struct CreateEscrow<'info> {
    #[account(mut)]
    pub client: Signer<'info>,
    /// CHECK: only stored; it is the sole possible payout destination.
    pub freelancer: UncheckedAccount<'info>,
    /// CHECK: only stored; the key allowed to call `attest`.
    pub verifier: UncheckedAccount<'info>,
    /// CHECK: only stored; the key allowed to call `resolve`.
    pub arbiter: UncheckedAccount<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        token::mint = mint,
        token::authority = client,
        token::token_program = token_program,
    )]
    pub client_token: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init,
        payer = client,
        space = 8 + Escrow::INIT_SPACE,
        seeds = [b"escrow", client.key().as_ref(), &escrow_id.to_le_bytes()],
        bump,
    )]
    pub escrow: Account<'info, Escrow>,
    #[account(
        init,
        payer = client,
        associated_token::mint = mint,
        associated_token::authority = escrow,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Attest<'info> {
    pub verifier: Signer<'info>,
    #[account(mut, has_one = verifier @ SignoffError::Unauthorized)]
    pub escrow: Account<'info, Escrow>,
}

#[derive(Accounts)]
pub struct Dispute<'info> {
    pub client: Signer<'info>,
    #[account(mut, has_one = client @ SignoffError::Unauthorized)]
    pub escrow: Account<'info, Escrow>,
}

#[derive(Accounts)]
pub struct Release<'info> {
    /// Anyone; pays for the freelancer's token account if it doesn't exist.
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        has_one = mint @ SignoffError::InvalidMint,
        has_one = freelancer @ SignoffError::InvalidParty,
        has_one = client @ SignoffError::InvalidParty,
    )]
    pub escrow: Account<'info, Escrow>,
    /// CHECK: checked against escrow.freelancer by has_one.
    pub freelancer: UncheckedAccount<'info>,
    /// CHECK: checked against escrow.client by has_one; receives vault rent.
    #[account(mut)]
    pub client: UncheckedAccount<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = escrow,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = freelancer,
        associated_token::token_program = token_program,
    )]
    pub freelancer_token: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Resolve<'info> {
    #[account(mut)]
    pub arbiter: Signer<'info>,
    #[account(
        mut,
        has_one = arbiter @ SignoffError::Unauthorized,
        has_one = mint @ SignoffError::InvalidMint,
        has_one = freelancer @ SignoffError::InvalidParty,
        has_one = client @ SignoffError::InvalidParty,
    )]
    pub escrow: Box<Account<'info, Escrow>>,
    /// CHECK: checked against escrow.freelancer by has_one.
    pub freelancer: UncheckedAccount<'info>,
    /// CHECK: checked against escrow.client by has_one; receives vault rent.
    #[account(mut)]
    pub client: UncheckedAccount<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = escrow,
        associated_token::token_program = token_program,
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = arbiter,
        associated_token::mint = mint,
        associated_token::authority = freelancer,
        associated_token::token_program = token_program,
    )]
    pub freelancer_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = arbiter,
        associated_token::mint = mint,
        associated_token::authority = client,
        associated_token::token_program = token_program,
    )]
    pub client_token: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut)]
    pub client: Signer<'info>,
    #[account(
        mut,
        has_one = client @ SignoffError::Unauthorized,
        has_one = mint @ SignoffError::InvalidMint,
    )]
    pub escrow: Account<'info, Escrow>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = escrow,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = client,
        associated_token::mint = mint,
        associated_token::authority = client,
        associated_token::token_program = token_program,
    )]
    pub client_token: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

// ------------------------------------------------------------------- state

#[account]
#[derive(InitSpace)]
pub struct Escrow {
    pub client: Pubkey,
    pub freelancer: Pubkey,
    pub verifier: Pubkey,
    pub arbiter: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub escrow_id: u64,
    pub criteria_hash: [u8; 32],
    pub evidence_hash: [u8; 32],
    pub report_hash: [u8; 32],
    pub status: Status,
    pub attempts: u8,
    pub created_at: i64,
    pub deadline: i64,
    pub dispute_window: i64,
    pub release_at: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum Status {
    Funded,
    Approved,
    Disputed,
    Released,
    Refunded,
}

// ------------------------------------------------------------------ events

#[event]
pub struct EscrowCreated {
    pub escrow: Pubkey,
    pub client: Pubkey,
    pub freelancer: Pubkey,
    pub amount: u64,
    pub criteria_hash: [u8; 32],
    pub deadline: i64,
}

#[event]
pub struct Attested {
    pub escrow: Pubkey,
    pub passed: bool,
    pub evidence_hash: [u8; 32],
    pub report_hash: [u8; 32],
    pub attempt: u8,
    pub release_at: i64,
}

#[event]
pub struct Disputed {
    pub escrow: Pubkey,
}

#[event]
pub struct Settled {
    pub escrow: Pubkey,
    pub to_freelancer: bool,
    pub amount: u64,
}

// ------------------------------------------------------------------ errors

#[error_code]
pub enum SignoffError {
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Deadline must be in the future")]
    InvalidDeadline,
    #[msg("Dispute window must be between 1 second and 30 days")]
    InvalidDisputeWindow,
    #[msg("Invalid party")]
    InvalidParty,
    #[msg("Wrong mint for this escrow")]
    InvalidMint,
    #[msg("Signer is not allowed to do this")]
    Unauthorized,
    #[msg("Escrow is not in the right state for this action")]
    InvalidStatus,
    #[msg("The escrow deadline has passed")]
    DeadlinePassed,
    #[msg("The escrow deadline has not been reached")]
    DeadlineNotReached,
    #[msg("The dispute window has closed")]
    WindowClosed,
    #[msg("The dispute window is still open")]
    WindowOpen,
    #[msg("Arithmetic overflow")]
    Overflow,
}
