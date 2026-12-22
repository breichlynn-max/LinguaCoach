// quick lil note: database context lives here, the big map between csharp and postgres.
// This using lets us access the User entity
// from the Domain project.
using LinguaCoach.Domain.Entities;

// This using lets us access the enums
// we created for Role, Language, and CEFR level.
using LinguaCoach.Domain.Enums;

// This using gives us access to Entity Framework Core classes
// like DbContext, DbSet, and ModelBuilder.
using Microsoft.EntityFrameworkCore;

// This namespace tells C# where this file belongs.
namespace LinguaCoach.Infrastructure.Persistence;

// AppDbContext is the main EF Core class
// that connects your C# models to the PostgreSQL database.
public class AppDbContext : DbContext
{
    // This constructor receives database options from Program.cs.
    // Those options include the PostgreSQL connection string.
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    // This represents the users table in the database.
    // EF Core uses this property to query and save User records.
    public DbSet<User> Users => Set<User>();

    // This represents the scenarios table in the database.
    // EF Core uses this property to query and save scenarios.
    public DbSet<Scenario> Scenarios => Set<Scenario>();

    // This represents the auth_sessions table in the database.
    // EF Core uses this property to query and save authentication sessions.
    public DbSet<AuthSession> AuthSessions => Set<AuthSession>();

    // This represents the practice_sessions table in the database.
    // EF Core uses this property to query and save practice sessions.
    public DbSet<PracticeSession> PracticeSessions => Set<PracticeSession>();

    // This represents the utterances table in the database.
    // EF Core uses this property to query and save utterances.
    public DbSet<Utterance> Utterances => Set<Utterance>();

    // This represents the corrections table in the database.
    // EF Core uses this property to query and save corrections.
    public DbSet<Correction> Corrections => Set<Correction>();

    // This represents the srs_cards table in the database.
    public DbSet<SrsCard> SrsCards => Set<SrsCard>();

    // This represents the srs_review_logs table in the database.
    public DbSet<SrsReviewLog> SrsReviewLogs => Set<SrsReviewLog>();

    // This represents the password_reset_tokens table in the database.
    // EF Core uses this property to query and save reset tokens.
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    // This method lets us configure exactly how the User entity
    // maps to the database table and columns.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // This calls the base EF Core configuration first.
        base.OnModelCreating(modelBuilder);

        // This block configures the User entity.
        modelBuilder.Entity<User>(entity =>
        {
            // This tells EF Core that the table name in PostgreSQL is "users".
            entity.ToTable("users");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps the Id property to a column named "id".
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps FullName to "full_name".
            // IsRequired means it cannot be null.
            // HasMaxLength sets a maximum length in the database.
            entity.Property(x => x.FullName)
                .HasColumnName("full_name")
                .IsRequired()
                .HasMaxLength(200);

            // This maps Email to "email".
            entity.Property(x => x.Email)
                .HasColumnName("email")
                .IsRequired()
                .HasMaxLength(200);

            // This maps Username to "username".
            entity.Property(x => x.Username)
                .HasColumnName("username")
                .IsRequired()
                .HasMaxLength(100);

            // This maps PasswordHash to "password_hash".
            entity.Property(x => x.PasswordHash)
                .HasColumnName("password_hash")
                .IsRequired();

            // This maps the Role enum to a column named "role".
            // For now, EF Core will store the enum as an integer.
            entity.Property(x => x.Role)
                .HasColumnName("role")
                .IsRequired();

            // This maps PreferredInterfaceLanguage to "preferred_interface_language".
            entity.Property(x => x.PreferredInterfaceLanguage)
                .HasColumnName("preferred_interface_language")
                .IsRequired();

            // This maps TargetLearningLanguage to "target_learning_language".
            entity.Property(x => x.TargetLearningLanguage)
                .HasColumnName("target_learning_language")
                .IsRequired();

            // This maps CefrSelfAssessment to "cefr_self_assessment".
            entity.Property(x => x.CefrSelfAssessment)
                .HasColumnName("cefr_self_assessment")
                .IsRequired();

            // This maps AnalyticsConsent to "analytics_consent".
            entity.Property(x => x.AnalyticsConsent)
                .HasColumnName("analytics_consent")
                .IsRequired();

            // This maps AudioRetentionConsent to "audio_retention_consent".
            entity.Property(x => x.AudioRetentionConsent)
                .HasColumnName("audio_retention_consent")
                .IsRequired();

            // This maps CreatedAt to "created_at".
            entity.Property(x => x.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            // This maps UpdatedAt to "updated_at".
            entity.Property(x => x.UpdatedAt)
                .HasColumnName("updated_at")
                .IsRequired();

            // This creates a unique index on Email
            // so two users cannot have the same email.
            entity.HasIndex(x => x.Email).IsUnique();

            // This creates a unique index on Username
            // so two users cannot have the same username.
            entity.HasIndex(x => x.Username).IsUnique();

            // This block configures the AuthSession entity.
            modelBuilder.Entity<AuthSession>(entity =>
            {
                // This tells EF Core that the table name in PostgreSQL is "auth_sessions".
                entity.ToTable("auth_sessions");

                // This tells EF Core that Id is the primary key.
                entity.HasKey(x => x.Id);

                // This maps Id to the "id" column.
                entity.Property(x => x.Id)
                    .HasColumnName("id");

                // This maps UserId to the "user_id" column.
                entity.Property(x => x.UserId)
                    .HasColumnName("user_id")
                    .IsRequired();

                // This maps SessionToken to the "session_token" column.
                entity.Property(x => x.SessionToken)
                    .HasColumnName("session_token")
                    .IsRequired();

                // This maps CreatedAt to the "created_at" column.
                entity.Property(x => x.CreatedAt)
                    .HasColumnName("created_at")
                    .IsRequired();

                // This maps ExpiresAtUtc to the "expires_at_utc" column.
                entity.Property(x => x.ExpiresAtUtc)
                    .HasColumnName("expires_at_utc")
                    .IsRequired();

                // This maps IsRevoked to the "is_revoked" column.
                entity.Property(x => x.IsRevoked)
                    .HasColumnName("is_revoked")
                    .IsRequired();

                // This configures the relationship:
                // one User can have many AuthSessions,
                // and each AuthSession belongs to one User.
                entity.HasOne(x => x.User)
                    .WithMany(x => x.AuthSessions)
                    .HasForeignKey(x => x.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                // This creates a unique index on SessionToken
                // so no two sessions can have the same token.
                entity.HasIndex(x => x.SessionToken).IsUnique();
            });
        });

        // This block configures the Scenario entity.
        modelBuilder.Entity<Scenario>(entity =>
        {
            // This tells EF Core that the table name in PostgreSQL is "scenarios".
            entity.ToTable("scenarios");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to the "id" column.
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps Title to the "title" column.
            entity.Property(x => x.Title)
                .HasColumnName("title")
                .IsRequired()
                .HasMaxLength(200);

            // This maps Language to the "language" column.
            entity.Property(x => x.Language)
                .HasColumnName("language")
                .IsRequired();

            // This maps CefrLevel to the "cefr_level" column.
            entity.Property(x => x.CefrLevel)
                .HasColumnName("cefr_level")
                .IsRequired();

            // This maps Goals to the "goals" column.
            entity.Property(x => x.Goals)
                .HasColumnName("goals")
                .IsRequired();

            // This maps Hints to the "hints" column.
            entity.Property(x => x.Hints)
                .HasColumnName("hints")
                .IsRequired();

            // This maps Vocabulary to the "vocabulary" column.
            entity.Property(x => x.Vocabulary)
                .HasColumnName("vocabulary")
                .IsRequired();

            // This maps Instructions to the "instructions" column.
            entity.Property(x => x.Instructions)
                .HasColumnName("instructions")
                .IsRequired();

            // This maps IsArchived to the "is_archived" column.
            entity.Property(x => x.IsArchived)
                .HasColumnName("is_archived")
                .IsRequired();

            // This maps CreatedAt to the "created_at" column.
            entity.Property(x => x.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            // This maps UpdatedAt to the "updated_at" column.
            entity.Property(x => x.UpdatedAt)
                .HasColumnName("updated_at")
                .IsRequired();
        });
        // This block configures the PracticeSession entity.
        modelBuilder.Entity<PracticeSession>(entity =>
        {
            // This tells EF Core that the table name in PostgreSQL is "practice_sessions".
            entity.ToTable("practice_sessions");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to the "id" column.
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps UserId to the "user_id" column.
            entity.Property(x => x.UserId)
                .HasColumnName("user_id")
                .IsRequired();

            // This maps ScenarioId to the "scenario_id" column.
            entity.Property(x => x.ScenarioId)
                .HasColumnName("scenario_id")
                .IsRequired();

            // This maps StartedAt to the "started_at" column.
            entity.Property(x => x.StartedAt)
                .HasColumnName("started_at")
                .IsRequired();

            // This maps EndedAt to the "ended_at" column.
            // It is optional because the session may still be active.
            entity.Property(x => x.EndedAt)
                .HasColumnName("ended_at");

            // This maps OverallScore to the "overall_score" column.
            // It is optional because the session may not be scored yet.
            entity.Property(x => x.OverallScore)
                .HasColumnName("overall_score");

            // This maps IsCompleted to the "is_completed" column.
            entity.Property(x => x.IsCompleted)
                .HasColumnName("is_completed")
                .IsRequired();

            // This configures the relationship:
            // one User can have many PracticeSessions,
            // and each PracticeSession belongs to one User.
            entity.HasOne(x => x.User)
                .WithMany(x => x.PracticeSessions)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // This configures the relationship:
            // one Scenario can have many PracticeSessions,
            // and each PracticeSession belongs to one Scenario.
            entity.HasOne(x => x.Scenario)
                .WithMany(x => x.PracticeSessions)
                .HasForeignKey(x => x.ScenarioId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        // This block configures the Utterance entity.
        modelBuilder.Entity<Utterance>(entity =>
        {
            // This tells EF Core that the table name in PostgreSQL is "utterances".
            entity.ToTable("utterances");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to the "id" column.
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps PracticeSessionId to the "practice_session_id" column.
            entity.Property(x => x.PracticeSessionId)
                .HasColumnName("practice_session_id")
                .IsRequired();

            // This maps Speaker to the "speaker" column.
            entity.Property(x => x.Speaker)
                .HasColumnName("speaker")
                .IsRequired()
                .HasMaxLength(50);

            // This maps Text to the "text" column.
            entity.Property(x => x.Text)
                .HasColumnName("text")
                .IsRequired();

            // This maps SequenceNumber to the "sequence_number" column.
            entity.Property(x => x.SequenceNumber)
                .HasColumnName("sequence_number")
                .IsRequired();

            // This maps CreatedAt to the "created_at" column.
            entity.Property(x => x.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            // This configures the relationship:
            // one PracticeSession can have many Utterances,
            // and each Utterance belongs to one PracticeSession.
            entity.HasOne(x => x.PracticeSession)
                .WithMany(x => x.Utterances)
                .HasForeignKey(x => x.PracticeSessionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // This block configures the Correction entity.
        modelBuilder.Entity<Correction>(entity =>
        {
            // This tells EF Core that the table name in PostgreSQL is "corrections".
            entity.ToTable("corrections");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to the "id" column.
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps PracticeSessionId to the "practice_session_id" column.
            entity.Property(x => x.PracticeSessionId)
                .HasColumnName("practice_session_id")
                .IsRequired();

            // This maps UtteranceId to the "utterance_id" column.
            entity.Property(x => x.UtteranceId)
                .HasColumnName("utterance_id");

            // This maps SourceText to the "source_text" column.
            entity.Property(x => x.SourceText)
                .HasColumnName("source_text")
                .IsRequired();

            // This maps CorrectedText to the "corrected_text" column.
            entity.Property(x => x.CorrectedText)
                .HasColumnName("corrected_text")
                .IsRequired();

            // This maps Explanation to the "explanation" column.
            entity.Property(x => x.Explanation)
                .HasColumnName("explanation")
                .IsRequired();

            // This maps CorrectionType to the "correction_type" column.
            entity.Property(x => x.CorrectionType)
                .HasColumnName("correction_type")
                .IsRequired()
                .HasMaxLength(50);

            // This maps IsApproved to the "is_approved" column.
            entity.Property(x => x.IsApproved)
                .HasColumnName("is_approved")
                .IsRequired();

            // This maps ApprovalNote to the "approval_note" column.
            entity.Property(x => x.ApprovalNote)
                .HasColumnName("approval_note");

            // This maps CreatedAt to the "created_at" column.
            entity.Property(x => x.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            // This maps ApprovedAt to the "approved_at" column.
            entity.Property(x => x.ApprovedAt)
                .HasColumnName("approved_at");

            // This configures the relationship to PracticeSession.
            entity.HasOne(x => x.PracticeSession)
                .WithMany(x => x.Corrections)
                .HasForeignKey(x => x.PracticeSessionId)
                .OnDelete(DeleteBehavior.Cascade);

            // This configures the optional relationship to Utterance.
            entity.HasOne(x => x.Utterance)
                .WithMany(x => x.Corrections)
                .HasForeignKey(x => x.UtteranceId)
                .OnDelete(DeleteBehavior.SetNull);
        });
        // This block configures the SrsCard entity.
        modelBuilder.Entity<SrsCard>(entity =>
        {
            // This tells EF Core the table name is "srs_cards".
            entity.ToTable("srs_cards");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to "id".
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps UserId to "user_id".
            entity.Property(x => x.UserId)
                .HasColumnName("user_id")
                .IsRequired();

            // This maps CorrectionId to "correction_id".
            entity.Property(x => x.CorrectionId)
                .HasColumnName("correction_id");

            // This maps FrontText to "front_text".
            entity.Property(x => x.FrontText)
                .HasColumnName("front_text")
                .IsRequired();

            // This maps BackText to "back_text".
            entity.Property(x => x.BackText)
                .HasColumnName("back_text")
                .IsRequired();

            // This maps IntervalDays to "interval_days".
            entity.Property(x => x.IntervalDays)
                .HasColumnName("interval_days")
                .IsRequired();

            // This maps EaseFactor to "ease_factor".
            entity.Property(x => x.EaseFactor)
                .HasColumnName("ease_factor")
                .HasPrecision(5, 2)
                .IsRequired();

            // This maps NextReviewAtUtc to "next_review_at_utc".
            entity.Property(x => x.NextReviewAtUtc)
                .HasColumnName("next_review_at_utc")
                .IsRequired();

            // This maps ReviewCount to "review_count".
            entity.Property(x => x.ReviewCount)
                .HasColumnName("review_count")
                .IsRequired();

            // This maps IsActive to "is_active".
            entity.Property(x => x.IsActive)
                .HasColumnName("is_active")
                .IsRequired();

            // This maps CreatedAt to "created_at".
            entity.Property(x => x.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            // This maps UpdatedAt to "updated_at".
            entity.Property(x => x.UpdatedAt)
                .HasColumnName("updated_at")
                .IsRequired();

            // This configures the relationship to User.
            entity.HasOne(x => x.User)
                .WithMany(x => x.SrsCards)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // This configures the optional relationship to Correction.
            entity.HasOne(x => x.Correction)
                .WithMany(x => x.SrsCards)
                .HasForeignKey(x => x.CorrectionId)
                .OnDelete(DeleteBehavior.SetNull);
        });
        // This block configures the SrsReviewLog entity.
        modelBuilder.Entity<SrsReviewLog>(entity =>
        {
            // This tells EF Core the table name is "srs_review_logs".
            entity.ToTable("srs_review_logs");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to "id".
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps SrsCardId to "srs_card_id".
            entity.Property(x => x.SrsCardId)
                .HasColumnName("srs_card_id")
                .IsRequired();

            // This maps Rating to "rating".
            entity.Property(x => x.Rating)
                .HasColumnName("rating")
                .HasMaxLength(20)
                .IsRequired();

            // This maps IntervalDaysAfterReview to "interval_days_after_review".
            entity.Property(x => x.IntervalDaysAfterReview)
                .HasColumnName("interval_days_after_review")
                .IsRequired();

            // This maps NextReviewAtUtc to "next_review_at_utc".
            entity.Property(x => x.NextReviewAtUtc)
                .HasColumnName("next_review_at_utc")
                .IsRequired();

            // This maps ReviewedAtUtc to "reviewed_at_utc".
            entity.Property(x => x.ReviewedAtUtc)
                .HasColumnName("reviewed_at_utc")
                .IsRequired();

            // This configures the relationship to SrsCard.
            entity.HasOne(x => x.SrsCard)
                .WithMany(x => x.ReviewLogs)
                .HasForeignKey(x => x.SrsCardId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // This block configures the PasswordResetToken entity.
        modelBuilder.Entity<PasswordResetToken>(entity =>
        {
            // This tells EF Core that the table name is "password_reset_tokens".
            entity.ToTable("password_reset_tokens");

            // This tells EF Core that Id is the primary key.
            entity.HasKey(x => x.Id);

            // This maps Id to "id".
            entity.Property(x => x.Id)
                .HasColumnName("id");

            // This maps UserId to "user_id".
            entity.Property(x => x.UserId)
                .HasColumnName("user_id")
                .IsRequired();

            // This maps TokenHash to "token_hash".
            // We store only the SHA256 hash, never the raw reset token.
            entity.Property(x => x.TokenHash)
                .HasColumnName("token_hash")
                .IsRequired()
                .HasMaxLength(128);

            // This maps ExpiresAtUtc to "expires_at_utc".
            entity.Property(x => x.ExpiresAtUtc)
                .HasColumnName("expires_at_utc")
                .IsRequired();

            // This maps UsedAtUtc to "used_at_utc".
            entity.Property(x => x.UsedAtUtc)
                .HasColumnName("used_at_utc");

            // This maps CreatedAtUtc to "created_at_utc".
            entity.Property(x => x.CreatedAtUtc)
                .HasColumnName("created_at_utc")
                .IsRequired();

            // This configures the relationship to User.
            entity.HasOne(x => x.User)
                .WithMany(x => x.PasswordResetTokens)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // This helps the reset endpoint find valid tokens quickly.
            entity.HasIndex(x => new { x.UserId, x.TokenHash });
        });
    }
}
