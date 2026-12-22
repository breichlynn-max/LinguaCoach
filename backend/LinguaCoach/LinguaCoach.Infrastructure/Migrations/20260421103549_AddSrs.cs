// quick lil note: ef migration file, basically the database change history.
using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LinguaCoach.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSrs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "srs_cards",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    correction_id = table.Column<Guid>(type: "uuid", nullable: true),
                    front_text = table.Column<string>(type: "text", nullable: false),
                    back_text = table.Column<string>(type: "text", nullable: false),
                    interval_days = table.Column<int>(type: "integer", nullable: false),
                    ease_factor = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    next_review_at_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    review_count = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_srs_cards", x => x.id);
                    table.ForeignKey(
                        name: "FK_srs_cards_corrections_correction_id",
                        column: x => x.correction_id,
                        principalTable: "corrections",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_srs_cards_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "srs_review_logs",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    srs_card_id = table.Column<Guid>(type: "uuid", nullable: false),
                    rating = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    interval_days_after_review = table.Column<int>(type: "integer", nullable: false),
                    next_review_at_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    reviewed_at_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_srs_review_logs", x => x.id);
                    table.ForeignKey(
                        name: "FK_srs_review_logs_srs_cards_srs_card_id",
                        column: x => x.srs_card_id,
                        principalTable: "srs_cards",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_srs_cards_correction_id",
                table: "srs_cards",
                column: "correction_id");

            migrationBuilder.CreateIndex(
                name: "IX_srs_cards_user_id",
                table: "srs_cards",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_srs_review_logs_srs_card_id",
                table: "srs_review_logs",
                column: "srs_card_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "srs_review_logs");

            migrationBuilder.DropTable(
                name: "srs_cards");
        }
    }
}
