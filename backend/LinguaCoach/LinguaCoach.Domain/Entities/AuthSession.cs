// quick lil note: this entity maps app data to the database, so keep it lined up with ef.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

// This namespace tells C# where this entity belongs.
namespace LinguaCoach.Domain.Entities;

// This class represents a server-side authentication session.
// It stores a session token linked to a user.
public class AuthSession
{
    // This is the unique identifier of the session record.
    public Guid Id { get; set; }

    // This is the ID of the user who owns the session.
    public Guid UserId { get; set; }

    // This stores the random session token sent back to the client.
    public string SessionToken { get; set; } = string.Empty;

    // This stores when the session was created.
    public DateTime CreatedAt { get; set; }

    // This stores when the session expires.
    public DateTime ExpiresAtUtc { get; set; }

    // This tells whether the session has been revoked manually,
    // for example during logout.
    public bool IsRevoked { get; set; }

    // This navigation property lets Entity Framework understand
    // that this session belongs to one user.
    public User User { get; set; } = null!;
}