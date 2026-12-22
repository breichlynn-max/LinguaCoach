// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace LinguaCoach.Domain.Entities;

// This entity stores password reset tokens.
// Important: we store only the HASH of the token, not the raw token.
public class PasswordResetToken
{
    // Unique ID for this reset request.
    public Guid Id { get; set; }

    // The user who requested the reset.
    public Guid UserId { get; set; }

    // Hashed version of the reset token.
    public string TokenHash { get; set; } = string.Empty;

    // When the token expires.
    public DateTime ExpiresAtUtc { get; set; }

    // If not null, the token was already used.
    public DateTime? UsedAtUtc { get; set; }

    // When the token was created.
    public DateTime CreatedAtUtc { get; set; }

    // Navigation property to the user.
    public User User { get; set; } = null!;
}
