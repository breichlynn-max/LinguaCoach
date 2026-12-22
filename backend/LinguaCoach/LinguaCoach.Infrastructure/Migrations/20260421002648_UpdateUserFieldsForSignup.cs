// quick lil note: ef migration file, basically the database change history.
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LinguaCoach.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UpdateUserFieldsForSignup : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "analytics_consent",
                table: "users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "audio_retention_consent",
                table: "users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "cefr_self_assessment",
                table: "users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "preferred_interface_language",
                table: "users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "role",
                table: "users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "target_learning_language",
                table: "users",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "analytics_consent",
                table: "users");

            migrationBuilder.DropColumn(
                name: "audio_retention_consent",
                table: "users");

            migrationBuilder.DropColumn(
                name: "cefr_self_assessment",
                table: "users");

            migrationBuilder.DropColumn(
                name: "preferred_interface_language",
                table: "users");

            migrationBuilder.DropColumn(
                name: "role",
                table: "users");

            migrationBuilder.DropColumn(
                name: "target_learning_language",
                table: "users");
        }
    }
}
