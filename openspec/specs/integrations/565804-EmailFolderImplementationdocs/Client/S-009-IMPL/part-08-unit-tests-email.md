# Email and folder intake implementation guide, server (bold-idp-server) — Part 8 of 10: Email intake unit tests

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Unit tests for rules, filters, OAuth sign-in and the processor (including read-only mode).

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `tests/BoldIdp.UnitTests/EmailIntake/EmailSourceRulesTests.cs` | CREATE | 153 |
| 2 | `tests/BoldIdp.UnitTests/EmailIntake/EmailFilterTests.cs` | CREATE | 55 |
| 3 | `tests/BoldIdp.UnitTests/EmailIntake/EmailIntakeOAuthTests.cs` | CREATE | 211 |
| 4 | `tests/BoldIdp.UnitTests/EmailIntake/EmailIntakeProcessorTests.cs` | CREATE | 367 |

---

### 1. CREATE `tests/BoldIdp.UnitTests/EmailIntake/EmailSourceRulesTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **153 lines**.

~~~~csharp
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using Xunit;

namespace BoldIdp.UnitTests.EmailIntake;

/// <summary>S-009C AC-02, AC-03.</summary>
public sealed class EmailSourceRulesTests
{
    private static readonly Guid Tenant = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly DateTimeOffset Now = new(2026, 11, 23, 9, 0, 0, TimeSpan.Zero);

    internal static EmailSourceSettings Microsoft365(Func<EmailSourceSettings, EmailSourceSettings>? change = null)
    {
        var s = new EmailSourceSettings("Supplier invoices", EmailSourceType.Microsoft365, "ap@contoso.example", "ap@contoso.example", "Inbox",
            Array.Empty<string>(), null, true, true, AfterImportAction.MarkReadAndMove, "Processed", "Failed", 3, 5, true);
        return change is null ? s : change(s);
    }

    internal static EmailSourceSettings Gmail(Func<EmailSourceSettings, EmailSourceSettings>? change = null)
    {
        var s = new EmailSourceSettings("Purchase orders", EmailSourceType.Gmail, "orders@example.com", null, "Inbox",
            Array.Empty<string>(), null, true, true, AfterImportAction.MarkReadAndArchive, null, "Bold IDP - Failed", 3, 5, true);
        return change is null ? s : change(s);
    }

    private static IReadOnlyList<EmailSourceValidationError> ErrorsOf(EmailSourceSettings settings) =>
        Assert.Throws<EmailSourceValidationException>(() => EmailSource.Create(Tenant, settings, Now)).Errors;

    [Fact]
    public void Valid_Microsoft365_And_Gmail_Sources_Are_Created_Active()
    {
        var m = EmailSource.Create(Tenant, Microsoft365(), Now);
        var g = EmailSource.Create(Tenant, Gmail(), Now);
        Assert.Equal(EmailSourceStatus.Active, m.Status);
        Assert.Equal(EmailSourceStatus.Active, g.Status);
        Assert.Null(g.MailboxAddress);
        Assert.Equal("orders@example.com", g.MailboxToOpen);
    }

    [Theory]
    [InlineData(EmailSourceType.Microsoft365, true, new[] { AfterImportAction.MarkReadAndMove, AfterImportAction.MarkRead, AfterImportAction.Move, AfterImportAction.MoveToDeletedItems })]
    [InlineData(EmailSourceType.Microsoft365, false, new[] { AfterImportAction.Move, AfterImportAction.MoveToDeletedItems })]
    [InlineData(EmailSourceType.Gmail, true, new[] { AfterImportAction.MarkReadAndArchive, AfterImportAction.MarkRead, AfterImportAction.Archive, AfterImportAction.MoveToTrash })]
    [InlineData(EmailSourceType.Gmail, false, new[] { AfterImportAction.Archive, AfterImportAction.MoveToTrash })]
    public void Allowed_Actions_Follow_Type_And_Unread_Setting(EmailSourceType type, bool onlyUnread, AfterImportAction[] expected) =>
        Assert.Equal(expected, EmailIntakeRules.AllowedActions(type, onlyUnread));

    [Fact]
    public void Mark_As_Read_Is_Rejected_When_Only_Unread_Is_Off()
    {
        var errors = ErrorsOf(Gmail(s => s with { OnlyUnread = false, AfterImport = AfterImportAction.MarkReadAndArchive }));
        Assert.Contains(errors, e => e.Field == "afterImport");
    }

    [Fact]
    public void Gmail_Actions_Are_Rejected_For_Microsoft365()
    {
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { AfterImport = AfterImportAction.Archive })), e => e.Field == "afterImport");
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Name_Is_Required(string name) => Assert.Contains(ErrorsOf(Microsoft365(s => s with { Name = name })), e => e.Field == "name");

    [Fact]
    public void Name_Over_100_Characters_Is_Rejected() =>
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { Name = new string('a', 101) })), e => e.Field == "name");

    [Fact]
    public void Account_Is_Required() => Assert.Contains(ErrorsOf(Gmail(s => s with { Account = "" })), e => e.Field == "account");

    [Theory]
    [InlineData(null)]
    [InlineData("not-an-address")]
    public void Microsoft365_Needs_A_Valid_Mailbox(string? mailbox) =>
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { MailboxAddress = mailbox })), e => e.Field == "mailboxAddress");

    [Fact]
    public void Imported_Folder_Is_Required_Only_For_Move_Actions()
    {
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { ImportedFolder = "" })), e => e.Field == "importedFolder");
        var markRead = EmailSource.Create(Tenant, Microsoft365(s => s with { AfterImport = AfterImportAction.MarkRead, ImportedFolder = "" }), Now);
        Assert.Null(markRead.ImportedFolder);
    }

    [Fact]
    public void Failure_Folder_Is_Always_Required_And_Must_Differ()
    {
        Assert.Contains(ErrorsOf(Gmail(s => s with { FailedFolder = "" })), e => e.Field == "failedFolder");
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { FailedFolder = "processed" })), e => e.Field == "failedFolder");
        Assert.Contains(ErrorsOf(Microsoft365(s => s with { FailedFolder = "Inbox" })), e => e.Field == "failedFolder");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    [InlineData(10)]
    public void Retries_Must_Be_1_3_Or_5(int retries) =>
        Assert.Contains(ErrorsOf(Gmail(s => s with { MaxRetries = retries })), e => e.Field == "maxRetries");

    [Theory]
    [InlineData(1)]
    [InlineData(30)]
    public void Poll_Interval_Must_Be_5_15_Or_60(int minutes) =>
        Assert.Contains(ErrorsOf(Gmail(s => s with { PollIntervalMinutes = minutes })), e => e.Field == "pollIntervalMinutes");

    [Fact]
    public void Status_Is_Paused_Then_NeedsAttention_Then_Active_After_Reconnect()
    {
        var source = EmailSource.Create(Tenant, Gmail(), Now);
        source.Pause(Now);
        Assert.Equal(EmailSourceStatus.Paused, source.Status);
        source.Resume(Now);
        source.MarkNeedsAttention("Sign-in expired.", Now);
        Assert.Equal(EmailSourceStatus.NeedsAttention, source.Status);
        Assert.False(source.IsDue(Now.AddHours(1)));
        source.Reconnect("orders@example.com", null, Now);
        Assert.Equal(EmailSourceStatus.Active, source.Status);
    }

    [Fact]
    public void Source_Is_Due_After_Its_Interval()
    {
        var source = EmailSource.Create(Tenant, Gmail(s => s with { PollIntervalMinutes = 15 }), Now);
        Assert.True(source.IsDue(Now));
        source.RecordCheck(Now);
        Assert.False(source.IsDue(Now.AddMinutes(14)));
        Assert.True(source.IsDue(Now.AddMinutes(15)));
    }

    [Fact]
    public void Request_Without_Action_Gets_The_Default_For_Type_And_Unread()
    {
        var settings = EmailSourceService.ToSettings(new EmailSourceRequest { Name = "x", Type = "Gmail", Account = "a@b.com", OnlyUnread = false, FailedFolder = "F" });
        Assert.Equal(AfterImportAction.Archive, settings.AfterImport);
    }

    [Fact]
    public void Request_With_Unknown_Type_Is_Rejected()
    {
        var ex = Assert.Throws<EmailSourceValidationException>(() => EmailSourceService.ToSettings(new EmailSourceRequest { Type = "Imap" }));
        Assert.Contains(ex.Errors, e => e.Field == "type");
    }

    [Fact]
    public void Leave_In_Mailbox_Is_Microsoft365_Only()
    {
        EmailSource.Create(Tenant, Microsoft365(s => s with { AfterImport = AfterImportAction.LeaveInMailbox }), Now);
        Assert.Contains(ErrorsOf(Gmail(s => s with { AfterImport = AfterImportAction.LeaveInMailbox })), e => e.Field == "afterImport");
    }
}
~~~~

### 2. CREATE `tests/BoldIdp.UnitTests/EmailIntake/EmailFilterTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **55 lines**.

~~~~csharp
using BoldIdp.Domain.EmailIntake;
using Xunit;

namespace BoldIdp.UnitTests.EmailIntake;

/// <summary>S-009C §4.5, §4.6, §4.8 (AC-04 to AC-06).</summary>
public sealed class EmailFilterTests
{
    [Theory]
    [InlineData("billing@northwind.com", true)]
    [InlineData("BILLING@NorthWind.com", true)]
    [InlineData("ap@partner.com", true)]
    [InlineData("AP@Partner.com", true)]
    [InlineData("other@partner.com", false)]
    [InlineData("billing@northwind.com.evil.example", false)]
    [InlineData("", false)]
    public void Sender_Patterns_Match_Domains_And_Exact_Addresses(string from, bool expected)
    {
        var senders = EmailIntakeRules.ParseSenders(new[] { "*@northwind.com, ap@partner.com" });
        Assert.Equal(expected, EmailIntakeRules.SenderAllowed(from, senders));
    }

    [Fact]
    public void Empty_Sender_List_Accepts_Everyone() => Assert.True(EmailIntakeRules.SenderAllowed("anyone@example.com", Array.Empty<string>()));

    [Fact]
    public void At_Domain_Pattern_Works_Like_Star_At_Domain() =>
        Assert.True(EmailIntakeRules.SenderAllowed("x@fabrikam.example", new[] { "@fabrikam.example" }));

    [Theory]
    [InlineData("Invoice INV-2024", "invoice", true)]
    [InlineData("Your INVOICE is ready", "Invoice", true)]
    [InlineData("Purchase order", "invoice", false)]
    [InlineData("anything", null, true)]
    [InlineData("anything", "  ", true)]
    public void Subject_Is_A_Case_Insensitive_Substring(string subject, string? filter, bool expected) =>
        Assert.Equal(expected, EmailIntakeRules.SubjectAllowed(subject, filter));

    [Theory]
    [InlineData("a.pdf", null, true)]
    [InlineData("a.PDF", "application/octet-stream", true)]
    [InlineData("scan.jpeg", null, true)]
    [InlineData("scan.jpg", null, true)]
    [InlineData("logo.png", null, true)]
    [InlineData("noext", "application/pdf", true)]
    [InlineData("sheet.xlsx", null, false)]
    [InlineData("photo.heic", "image/heic", false)]
    [InlineData("doc.docx", null, false)]
    public void Only_Pdf_Jpg_And_Png_Are_Supported(string fileName, string? contentType, bool expected) =>
        Assert.Equal(expected, EmailIntakeRules.IsSupportedAttachment(fileName, contentType));

    [Fact]
    public void Parse_Senders_Splits_Trims_And_Drops_Duplicates() =>
        Assert.Equal(new[] { "*@a.com", "b@c.com" }, EmailIntakeRules.ParseSenders(new[] { " *@a.com ,b@c.com", "", "B@C.com" }));
}
~~~~

### 3. CREATE `tests/BoldIdp.UnitTests/EmailIntake/EmailIntakeOAuthTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **211 lines**.

~~~~csharp
using BoldIdp.Application;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Infrastructure.EmailIntake;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace BoldIdp.UnitTests.EmailIntake;

/// <summary>S-009C v1.1: popup sign-in, token refresh and encrypted storage, with a scripted provider (no network).</summary>
public sealed class EmailIntakeOAuthTests
{
    private static readonly Guid Tenant = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly string[] Origins = { "http://localhost:5173" };

    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 11, 23, 9, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class Tenancy : ITenantProvider
    {
        public Guid GetTenantId() => Tenant;
    }

    private sealed class ScriptedProvider : IMailboxOAuthProvider
    {
        public EmailSourceType Type => EmailSourceType.Gmail;
        public string RouteName => "google";
        public bool IsConfigured { get; set; } = true;
        public string? LastVerifier { get; private set; }
        public string? RefreshToReturn { get; set; } = "refresh-1";
        public string Scopes { get; set; } = "openid email https://www.googleapis.com/auth/gmail.modify";
        public Exception? RefreshFailure { get; set; }
        public int Refreshes { get; private set; }
        public List<string> Revoked { get; } = new();

        public string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri) => $"https://accounts.example/auth?state={state}&challenge={codeChallenge}&redirect={redirectUri}";

        public Task<OAuthTokenResult> ExchangeCodeAsync(string code, string codeVerifier, string redirectUri, CancellationToken cancellationToken = default)
        {
            LastVerifier = codeVerifier;
            return Task.FromResult(new OAuthTokenResult("access-1", 3600, RefreshToReturn, Scopes));
        }

        public Task<OAuthTokenResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default)
        {
            Refreshes++;
            if (RefreshFailure is not null) throw RefreshFailure;
            return Task.FromResult(new OAuthTokenResult($"access-{Refreshes + 1}", 3600, "refresh-rotated", Scopes));
        }

        public Task<string> GetAccountAsync(string accessToken, CancellationToken cancellationToken = default) => Task.FromResult("person@example.com");

        public Task RevokeAsync(string refreshToken, CancellationToken cancellationToken = default)
        {
            Revoked.Add(refreshToken);
            return Task.CompletedTask;
        }
    }

    private sealed class Fixture
    {
        public Clock Clock { get; } = new();
        public ScriptedProvider Provider { get; } = new();
        public InMemoryMailboxConnectionStore Connections { get; } = new();
        public InMemoryOAuthStateStore States { get; }
        public EmailIntakeOptions Options { get; } = new() { ConnectorMode = EmailIntakeOptions.LiveMode, OAuth = new EmailIntakeOAuthOptions { RedirectBaseUrl = "https://localhost:56432/" } };

        public Fixture() => States = new InMemoryOAuthStateStore(Clock);

        public MailboxOAuthService OAuth => new(new IMailboxOAuthProvider[] { Provider }, States, Connections, new Tenancy(), Clock, Microsoft.Extensions.Options.Options.Create(Options), NullLogger<MailboxOAuthService>.Instance);

        public LiveMailboxAccess Access { get; private set; } = null!;

        public LiveMailboxAccess NewAccess() => Access = new LiveMailboxAccess(Connections, new IMailboxOAuthProvider[] { Provider }, Clock, NullLogger<LiveMailboxAccess>.Instance);
    }


    [Fact]
    public async Task Popup_Sign_In_Stores_A_Connection_And_Reports_It_Once()
    {
        var f = new Fixture();
        var start = f.OAuth.Start("google", "http://localhost:5173/", Origins);
        Assert.Contains("redirect=https://localhost:56432/api/v1/email-sources/oauth/google/callback", start.AuthorizationUrl);
        Assert.Equal("Pending", f.OAuth.GetResult(start.State)!.Status);

        var (result, origin) = await f.OAuth.HandleCallbackAsync("google", "code-1", start.State, null, null);

        Assert.Equal("Completed", result.Status);
        Assert.Equal("person@example.com", result.Account);
        Assert.Equal("http://localhost:5173", origin);
        Assert.Contains(MailboxOAuthService.CodeChallenge(f.Provider.LastVerifier!), start.AuthorizationUrl);
        var stored = await f.Connections.GetAsync(Tenant, result.ConnectionId!.Value);
        Assert.Equal("refresh-1", stored!.RefreshToken);
        Assert.Equal("Completed", f.OAuth.GetResult(start.State)!.Status);

        var (replay, _) = await f.OAuth.HandleCallbackAsync("google", "code-1", start.State, null, null);
        Assert.Equal("Failed", replay.Status);
    }

    [Fact]
    public void Start_Rejects_Unknown_Origins_Unconfigured_Providers_And_Fake_Mode()
    {
        var f = new Fixture();
        Assert.Throws<OAuthSignInException>(() => f.OAuth.Start("google", "https://evil.example", Origins));
        f.Provider.IsConfigured = false;
        Assert.Throws<OAuthSignInException>(() => f.OAuth.Start("google", Origins[0], Origins));
        f.Provider.IsConfigured = true;
        f.Options.ConnectorMode = EmailIntakeOptions.FakeMode;
        Assert.Throws<OAuthSignInException>(() => f.OAuth.Start("google", Origins[0], Origins));
    }

    [Fact]
    public async Task Denied_Consent_Missing_Offline_Access_Or_Expired_State_Fail()
    {
        var f = new Fixture();
        var denied = f.OAuth.Start("google", Origins[0], Origins);
        Assert.Equal("Access was not granted.", (await f.OAuth.HandleCallbackAsync("google", null, denied.State, "access_denied", null)).Result.Error);

        f.Provider.RefreshToReturn = null;
        var noOffline = f.OAuth.Start("google", Origins[0], Origins);
        Assert.Equal("Failed", (await f.OAuth.HandleCallbackAsync("google", "c", noOffline.State, null, null)).Result.Status);

        f.Provider.RefreshToReturn = "r";
        var expired = f.OAuth.Start("google", Origins[0], Origins);
        f.Clock.Now = f.Clock.Now.AddMinutes(11);
        Assert.Equal("Failed", (await f.OAuth.HandleCallbackAsync("google", "c", expired.State, null, null)).Result.Status);
        Assert.Empty(await f.Connections.ListAllAsync());
    }

    [Fact]
    public async Task Access_Tokens_Are_Cached_Refreshed_And_Rotated()
    {
        var f = new Fixture();
        var connection = new MailboxConnection(Guid.NewGuid(), Tenant, EmailSourceType.Gmail, "person@example.com", "refresh-1", "s", f.Clock.Now, null);
        await f.Connections.SaveAsync(connection);
        var access = f.NewAccess();

        var first = await access.ResolveAsync(Tenant, EmailSourceType.Gmail, null, connection.Id);
        var second = await access.ResolveAsync(Tenant, EmailSourceType.Gmail, null, connection.Id);
        Assert.Equal(first.AccessToken, second.AccessToken);
        Assert.Equal(1, f.Provider.Refreshes);
        Assert.Equal("refresh-rotated", (await f.Connections.GetAsync(Tenant, connection.Id))!.RefreshToken);

        f.Clock.Now = f.Clock.Now.AddHours(1);
        await access.ResolveAsync(Tenant, EmailSourceType.Gmail, null, connection.Id);
        Assert.Equal(2, f.Provider.Refreshes);
    }

    [Fact]
    public async Task Rejected_Refresh_Or_Missing_Connection_Is_An_Authentication_Failure()
    {
        var f = new Fixture();
        var access = f.NewAccess();
        await Assert.ThrowsAsync<MailboxAuthenticationException>(() => access.ResolveAsync(Tenant, EmailSourceType.Gmail, null, Guid.NewGuid()));
        await Assert.ThrowsAsync<MailboxAuthenticationException>(() => access.ResolveAsync(Tenant, EmailSourceType.Gmail, "person@example.com", null));

        var connection = new MailboxConnection(Guid.NewGuid(), Tenant, EmailSourceType.Gmail, "person@example.com", "refresh-1", "s", f.Clock.Now, null);
        await f.Connections.SaveAsync(connection);
        f.Provider.RefreshFailure = new MailboxAuthenticationException("Sign-in expired.");
        await Assert.ThrowsAsync<MailboxAuthenticationException>(() => access.ResolveAsync(Tenant, EmailSourceType.Gmail, null, connection.Id));
        await Assert.ThrowsAsync<MailboxAuthenticationException>(() => access.ResolveAsync(Tenant, EmailSourceType.Microsoft365, null, connection.Id));
    }

    [Fact]
    public async Task Release_Revokes_And_Deletes_The_Connection()
    {
        var f = new Fixture();
        var connection = new MailboxConnection(Guid.NewGuid(), Tenant, EmailSourceType.Gmail, "person@example.com", "refresh-1", "s", f.Clock.Now, null);
        await f.Connections.SaveAsync(connection);

        await f.NewAccess().ReleaseAsync(Tenant, connection.Id);

        Assert.Equal(new[] { "refresh-1" }, f.Provider.Revoked);
        Assert.Null(await f.Connections.GetAsync(Tenant, connection.Id));
    }

    [Fact]
    public async Task File_Stores_Survive_A_Restart_And_Never_Write_The_Plain_Token()
    {
        var root = Path.Combine(Path.GetTempPath(), "boldidp-email-tests-" + Guid.NewGuid().ToString("N"));
        try
        {
            var paths = new EmailIntakeStoragePaths(root);
            var protection = DataProtectionProvider.Create(new DirectoryInfo(paths.Keys));
            var connection = new MailboxConnection(Guid.NewGuid(), Tenant, EmailSourceType.Microsoft365, "ap@contoso.example", "secret-refresh-token", "Mail.ReadWrite", DateTimeOffset.UtcNow, null);
            await new FileMailboxConnectionStore(paths, protection).SaveAsync(connection);
            var source = EmailSource.Create(Tenant, EmailSourceRulesTests.Microsoft365(s => s with { ConnectionId = connection.Id }), DateTimeOffset.UtcNow);
            source.MarkNeedsAttention("Sign-in expired.", DateTimeOffset.UtcNow);
            await new FileEmailSourceRepository(paths).SaveAsync(source);

            Assert.DoesNotContain("secret-refresh-token", File.ReadAllText(Path.Combine(root, "connections.json")));

            var reloadedConnection = await new FileMailboxConnectionStore(paths, DataProtectionProvider.Create(new DirectoryInfo(paths.Keys))).GetAsync(Tenant, connection.Id);
            Assert.Equal("secret-refresh-token", reloadedConnection!.RefreshToken);
            var reloaded = await new FileEmailSourceRepository(paths).GetAsync(Tenant, source.Id);
            Assert.Equal(connection.Id, reloaded!.ConnectionId);
            Assert.Equal(EmailSourceStatus.NeedsAttention, reloaded.Status);
            Assert.Equal(AfterImportAction.MarkReadAndMove, reloaded.AfterImport);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
        }
    }
}
~~~~

### 4. CREATE `tests/BoldIdp.UnitTests/EmailIntake/EmailIntakeProcessorTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **367 lines**.

~~~~csharp
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Infrastructure.EmailIntake;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BoldIdp.UnitTests.EmailIntake;

/// <summary>S-009C §4 processing rules (AC-04 to AC-11) against the fake mailbox.</summary>
public sealed class EmailIntakeProcessorTests
{
    private static readonly Guid Tenant = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly byte[] Pdf = new byte[20_000];
    private static readonly byte[] SmallImage = new byte[2_000];
    private static readonly byte[] LargeImage = new byte[40_000];

    private sealed class ManualClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 11, 23, 9, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class RecordingIngestor : IEmailDocumentIngestor
    {
        public List<string> Imported { get; } = new();

        /// <summary>File names that throw on import.</summary>
        public HashSet<string> Failing { get; } = new(StringComparer.OrdinalIgnoreCase);

        public Task<Guid> IngestAsync(EmailSource source, MailMessage message, MailAttachment attachment, CancellationToken cancellationToken = default)
        {
            if (Failing.Contains(attachment.FileName)) throw new InvalidOperationException("damaged file");
            Imported.Add(attachment.FileName);
            return Task.FromResult(Guid.NewGuid());
        }
    }

    private sealed class Fixture
    {
        public ManualClock Clock { get; } = new();
        public FakeMailboxStore Store { get; } = new();
        public InMemoryEmailSourceRepository Sources { get; } = new();
        public InMemoryEmailActivityRepository Activity { get; } = new();
        public InMemoryMailboxConnectionStore Connections { get; } = new();

        public FakeMailboxAccess Access => new(Store);
        public InMemoryEmailIntakeState State { get; } = new();
        public InMemoryEmailSourceLock Lock { get; } = new();
        public RecordingIngestor Ingestor { get; } = new();

        public EmailIntakeProcessor Processor => new(Sources, Activity, Access,
            new MailboxConnectorResolver(new IMailboxConnector[] { new FakeMicrosoft365Connector(Store), new FakeGmailConnector(Store) }),
            Ingestor, State, Clock, NullLogger<EmailIntakeProcessor>.Instance, Ledger);

        public InMemoryEmailImportLedger Ledger { get; } = new();

        public EmailIntakeScheduler Scheduler => new(Sources, Lock, Processor, Connections, Access, Clock, NullLogger<EmailIntakeScheduler>.Instance);

        public async Task<EmailSource> AddAsync(EmailSourceSettings settings)
        {
            var source = EmailSource.Create(Tenant, settings, Clock.Now);
            await Sources.SaveAsync(source);
            return source;
        }

        public string Deliver(EmailSource source, string from, string subject, params MailAttachment[] attachments) =>
            Store.Deliver(source.Type, source.MailboxToOpen, source.Folder, from, subject, attachments, Clock.Now);

        public IReadOnlyList<FakeMailboxStore.FakeMessage> In(EmailSource source, string folder) => Store.Messages(source.Type, source.MailboxToOpen, folder);

        public async Task<IReadOnlyList<EmailActivity>> ActivityAsync() => (await Activity.ListAsync(Tenant, null, 1, 100)).Items;
    }

    private static MailAttachment File(string name, byte[]? content = null, bool inline = false) =>
        new(name, name.EndsWith(".pdf") ? "application/pdf" : name.EndsWith(".png") ? "image/png" : "application/octet-stream", content ?? Pdf, inline);

    [Fact]
    public async Task Imports_Pdf_Jpg_And_Png_Then_Marks_Read_And_Moves()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365());
        f.Deliver(source, "billing@northwind.com", "Invoice 1", File("a.pdf"), File("b.jpg", LargeImage), File("c.png", LargeImage));

        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "a.pdf", "b.jpg", "c.png" }, f.Ingestor.Imported);
        Assert.Empty(f.In(source, "Inbox"));
        var moved = Assert.Single(f.In(source, "Processed"));
        Assert.True(moved.IsRead);
        var entry = Assert.Single(await f.ActivityAsync());
        Assert.Equal(EmailActivityResult.Imported, entry.Result);
        Assert.Equal(3, entry.DocumentIds.Count);
    }

    [Fact]
    public async Task Unsupported_Files_Are_Skipped_And_Named()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        f.Deliver(source, "a@b.com", "Mixed", File("a.pdf"), File("sheet.xlsx"));

        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "a.pdf" }, f.Ingestor.Imported);
        Assert.Contains("sheet.xlsx skipped (unsupported file type)", Assert.Single(await f.ActivityAsync()).Detail);
        Assert.Single(f.In(source, "Archive"));
    }

    [Fact]
    public async Task Inline_And_Small_Images_Are_Ignored_When_Enabled()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        f.Deliver(source, "a@b.com", "With logo", File("invoice.pdf"), File("logo.png", SmallImage), File("banner.png", LargeImage, inline: true));

        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "invoice.pdf" }, f.Ingestor.Imported);
    }

    [Fact]
    public async Task Small_Images_Are_Imported_When_Ignore_Is_Off()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { IgnoreInlineImages = false }));
        f.Deliver(source, "a@b.com", "Photo", File("small.png", SmallImage));

        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "small.png" }, f.Ingestor.Imported);
    }

    [Fact]
    public async Task Filtered_Messages_Are_Logged_Once_And_Left_In_Place()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365(s => s with { AllowedSenders = new[] { "*@northwind.com" }, SubjectContains = "invoice" }));
        f.Deliver(source, "sales@unknown.example", "Invoice offer", File("a.pdf"));
        f.Deliver(source, "billing@northwind.com", "Newsletter", File("b.pdf"));

        await f.Processor.RunAsync(source);
        await f.Processor.RunAsync(source);

        Assert.Empty(f.Ingestor.Imported);
        Assert.Equal(2, f.In(source, "Inbox").Count);
        var activity = await f.ActivityAsync();
        Assert.Equal(2, activity.Count);
        Assert.All(activity, a => Assert.Equal(EmailActivityResult.Skipped, a.Result));
        Assert.Contains(activity, a => a.Detail == "Sender is not on the allowed list.");
    }

    [Fact]
    public async Task Message_Without_Importable_Attachment_Is_Skipped_Once()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        f.Deliver(source, "a@b.com", "Hello");

        await f.Processor.RunAsync(source);
        await f.Processor.RunAsync(source);

        Assert.Equal("No attachment.", Assert.Single(await f.ActivityAsync()).Detail);
        Assert.Single(f.In(source, "Inbox"));
    }

    [Fact]
    public async Task Read_Messages_Are_Ignored_With_Only_Unread()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        f.Store.Deliver(source.Type, source.MailboxToOpen, "Inbox", "a@b.com", "Old", new[] { File("old.pdf") }, f.Clock.Now, isRead: true);

        await f.Processor.RunAsync(source);

        Assert.Empty(f.Ingestor.Imported);
    }

    [Fact]
    public async Task Failing_Message_Is_Retried_Then_Moved_To_Failure_Folder_Without_Duplicates()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365());
        f.Ingestor.Failing.Add("bad.pdf");
        f.Deliver(source, "a@b.com", "Two files", File("good.pdf"), File("bad.pdf"));

        await f.Processor.RunAsync(source);
        Assert.Single(f.In(source, "Inbox"));
        await f.Processor.RunAsync(source);
        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "good.pdf" }, f.Ingestor.Imported);
        Assert.Empty(f.In(source, "Inbox"));
        Assert.Single(f.In(source, "Failed"));
        Assert.Empty(f.In(source, "Processed"));
        var last = (await f.ActivityAsync()).First();
        Assert.Equal(EmailActivityResult.Failed, last.Result);
        Assert.Contains("moved to Failed", last.Detail);
    }

    [Fact]
    public async Task After_Import_Runs_Only_When_All_Attachments_Succeed()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { MaxRetries = 5 }));
        f.Ingestor.Failing.Add("b.pdf");
        f.Deliver(source, "a@b.com", "Pair", File("a.pdf"), File("b.pdf"));

        await f.Processor.RunAsync(source);
        Assert.Single(f.In(source, "Inbox"));
        Assert.Empty(f.In(source, "Archive"));

        f.Ingestor.Failing.Clear();
        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "a.pdf", "b.pdf" }, f.Ingestor.Imported);
        Assert.Single(f.In(source, "Archive"));
    }

    [Theory]
    [InlineData(AfterImportAction.MarkRead, "Inbox", true)]
    [InlineData(AfterImportAction.MoveToDeletedItems, "Deleted Items", false)]
    public async Task Microsoft365_Actions_Are_Applied(AfterImportAction action, string folder, bool read)
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365(s => s with { AfterImport = action }));
        f.Deliver(source, "a@b.com", "x", File("a.pdf"));

        await f.Processor.RunAsync(source);

        Assert.Equal(read, Assert.Single(f.In(source, folder)).IsRead);
    }

    [Fact]
    public async Task Gmail_Move_To_Trash_Is_Applied()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { OnlyUnread = false, AfterImport = AfterImportAction.MoveToTrash }));
        f.Deliver(source, "a@b.com", "x", File("a.pdf"));

        await f.Processor.RunAsync(source);

        Assert.Single(f.In(source, "Trash"));
    }

    [Fact]
    public async Task Revoked_Sign_In_Sets_Needs_Attention_And_Stops_Polling()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        f.Deliver(source, "a@b.com", "x", File("a.pdf"));
        f.Store.Revoke(source.Account);

        Assert.Equal(1, await f.Scheduler.RunOnceAsync());
        Assert.Equal(EmailSourceStatus.NeedsAttention, source.Status);

        f.Clock.Now = f.Clock.Now.AddHours(1);
        Assert.Equal(0, await f.Scheduler.RunOnceAsync());
        Assert.Empty(f.Ingestor.Imported);
    }

    [Fact]
    public async Task Throttling_Keeps_The_Source_Active()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Gmail());
        var processor = new EmailIntakeProcessor(f.Sources, f.Activity, f.Access,
            new MailboxConnectorResolver(new IMailboxConnector[] { new ThrottledConnector() }), f.Ingestor, f.State, f.Clock, NullLogger<EmailIntakeProcessor>.Instance);

        await processor.RunAsync(source);

        Assert.Equal(EmailSourceStatus.Active, source.Status);
        Assert.Equal(f.Clock.Now, source.LastCheckedOn);
    }

    private sealed class ThrottledConnector : FakeMailboxConnector
    {
        public ThrottledConnector() : base(EmailSourceType.Gmail, new FakeMailboxStore()) { }

        public override Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default) =>
            throw new MailboxTransientException("Gmail is busy (429).");
    }

    [Fact]
    public async Task Unused_Sign_Ins_Older_Than_A_Day_Are_Removed()
    {
        var f = new Fixture();
        var used = await f.AddAsync(EmailSourceRulesTests.Gmail());
        var old = new MailboxConnection(Guid.NewGuid(), Tenant, EmailSourceType.Gmail, "x@example.com", "r", "s", f.Clock.Now.AddDays(-2), null);
        var fresh = old with { Id = Guid.NewGuid(), CreatedOn = f.Clock.Now };
        await f.Connections.SaveAsync(old);
        await f.Connections.SaveAsync(fresh);

        Assert.Equal(1, await f.Scheduler.RemoveOrphanConnectionsAsync());
        Assert.Null(await f.Connections.GetAsync(Tenant, old.Id));
        Assert.NotNull(await f.Connections.GetAsync(Tenant, fresh.Id));
        Assert.NotNull(used);
    }

    [Fact]
    public async Task Scheduler_Skips_Paused_Not_Due_And_Locked_Sources()
    {
        var f = new Fixture();
        var paused = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { Enabled = false }));
        var due = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { Account = "two@example.com", PollIntervalMinutes = 15 }));
        var locked = await f.AddAsync(EmailSourceRulesTests.Gmail(s => s with { Account = "three@example.com" }));
        using var held = f.Lock.TryAcquire(locked.Id);

        Assert.Equal(1, await f.Scheduler.RunOnceAsync());
        Assert.Null(paused.LastCheckedOn);
        Assert.Equal(f.Clock.Now, due.LastCheckedOn);
        Assert.Null(locked.LastCheckedOn);

        f.Clock.Now = f.Clock.Now.AddMinutes(10);
        held!.Dispose();
        Assert.Equal(1, await f.Scheduler.RunOnceAsync());
        Assert.NotEqual(f.Clock.Now, due.LastCheckedOn);
    }

    [Fact]
    public async Task Leave_In_Mailbox_Imports_Each_Email_Once_And_Changes_Nothing()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365(s => s with { AfterImport = AfterImportAction.LeaveInMailbox }));
        f.Deliver(source, "billing@northwind.com", "Invoice 1", File("a.pdf"));

        await f.Processor.RunAsync(source);
        await f.Processor.RunAsync(source);

        Assert.Equal(new[] { "a.pdf" }, f.Ingestor.Imported);
        var stays = Assert.Single(f.In(source, "Inbox"));
        Assert.False(stays.IsRead);
        Assert.Empty(f.In(source, "Processed"));
        Assert.Contains("Left in the mailbox", Assert.Single(await f.ActivityAsync()).Detail);
    }

    [Fact]
    public async Task Leave_In_Mailbox_Ignores_Email_Received_Before_The_Source_Was_Created()
    {
        var f = new Fixture();
        var probe = EmailSource.Create(Tenant, EmailSourceRulesTests.Microsoft365(), f.Clock.Now);
        f.Deliver(probe, "billing@northwind.com", "Old invoice", File("old.pdf"));
        f.Clock.Now = f.Clock.Now.AddMinutes(1);
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365(s => s with { AfterImport = AfterImportAction.LeaveInMailbox }));

        await f.Processor.RunAsync(source);

        Assert.Empty(f.Ingestor.Imported);
        Assert.Empty(await f.ActivityAsync());
    }

    [Fact]
    public async Task Leave_In_Mailbox_Gives_Up_Without_Moving_After_Retries()
    {
        var f = new Fixture();
        var source = await f.AddAsync(EmailSourceRulesTests.Microsoft365(s => s with { AfterImport = AfterImportAction.LeaveInMailbox, MaxRetries = 1 }));
        f.Deliver(source, "billing@northwind.com", "Broken", File("bad.pdf"));
        f.Ingestor.Failing.Add("bad.pdf");

        await f.Processor.RunAsync(source);
        await f.Processor.RunAsync(source);

        Assert.Single(f.In(source, "Inbox"));
        Assert.Empty(f.In(source, "Failed"));
        Assert.Contains("left in the mailbox", Assert.Single(await f.ActivityAsync()).Detail);
    }
}
~~~~

---

When every file above is done, continue with Part 9.
