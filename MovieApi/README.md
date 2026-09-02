MovieApi backend (generated files)

How to run locally (requires .NET 8 SDK and SQL Server / LocalDB):

1. Open terminal in the project root: C:\Users\hp\Desktop\project\MovieApi
2. Restore packages:
   dotnet restore
3. Create database and apply migrations (if using LocalDB):
   dotnet ef migrations add InitialCreate
   dotnet ef database update
4. Run:
   dotnet run

Default seeded admin:
  email: admin@movie.local
  password: Password123!

Note: Update appsettings.json JWT Key before production.
