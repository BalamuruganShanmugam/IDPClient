# Email and folder intake implementation guide, server (bold-idp-server) — Part 9 of 10: Watched folder unit tests and API integration tests

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Folder unit tests use real temporary folders. Integration tests call the API through `WebApplicationFactory`.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `tests/BoldIdp.UnitTests/FolderIntake/FolderIntakeTests.cs` | CREATE | 372 |
| 2 | `tests/BoldIdp.IntegrationTests/EmailSourcesApiTests.cs` | CREATE | 173 |
| 3 | `tests/BoldIdp.IntegrationTests/FolderSourcesApiTests.cs` | CREATE | 126 |

---

### 1. CREATE `tests/BoldIdp.UnitTests/FolderIntake/FolderIntakeTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **372 lines**.

~~~~csharp
using BoldIdp.Application;
using BoldIdp.Application.FolderIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Domain.FolderIntake;
using BoldIdp.Infrastructure.EmailIntake;
using BoldIdp.Infrastructure.FolderIntake;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace BoldIdp.UnitTests.FolderIntake;

/// <summary>S-009D watched folder rules (AC-03 to AC-10) against real temporary folders.</summary>
public sealed class FolderIntakeTests : IDisposable
{
    private static readonly Guid Tenant = Guid.Parse("11111111-1111-1111-1111-111111111111");

    private readonly string _root = Path.Combine(Path.GetTempPath(), "boldidp-folder-tests", Guid.NewGuid().ToString("N"));
    private readonly string _inbox;
    private readonly ManualClock _clock = new();
    private readonly InMemoryFolderSourceRepository _sources = new();
    private readonly InMemoryEmailActivityRepository _activity = new();
    private readonly InMemoryEmailIntakeState _state = new();
    private readonly RecordingIngestor _ingestor = new();
    private readonly PhysicalFolderFileSystem _files = new();

    public FolderIntakeTests()
    {
        _inbox = Path.Combine(_root, "Invoices");
        Directory.CreateDirectory(_inbox);
    }

    public void Dispose()
    {
        try
        {
            Directory.Delete(_root, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    private sealed class ManualClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UtcNow;

        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class Tenancy : ITenantProvider
    {
        public Guid GetTenantId() => Tenant;
    }

    private sealed class RecordingIngestor : IFolderDocumentIngestor
    {
        public List<string> Imported { get; } = new();

        public HashSet<string> Failing { get; } = new(StringComparer.OrdinalIgnoreCase);

        public Task<Guid> IngestAsync(Guid tenantId, string fileName, byte[] content, CancellationToken cancellationToken = default)
        {
            if (Failing.Contains(fileName)) throw new InvalidOperationException("damaged file.");
            Imported.Add(fileName);
            return Task.FromResult(Guid.NewGuid());
        }
    }

    private IOptions<FolderIntakeOptions> Options(params string[] roots) =>
        Microsoft.Extensions.Options.Options.Create(new FolderIntakeOptions { AllowedRoots = roots.Length == 0 ? new[] { _root } : roots, MaxFileSizeMb = 1 });

    private FolderIntakeProcessor Processor(IOptions<FolderIntakeOptions>? options = null) =>
        new(_sources, _activity, _files, _ingestor, _state, options ?? Options(), _clock, NullLogger<FolderIntakeProcessor>.Instance);

    private FolderSourceService Service(IOptions<FolderIntakeOptions>? options = null) =>
        new(_sources, _activity, _files, new Tenancy(), options ?? Options(), _clock, NullLogger<FolderSourceService>.Instance);

    private static FolderSourceSettings Settings(string path, FolderAfterImport afterImport = FolderAfterImport.Move, int maxRetries = 3, string? pattern = null, bool subfolders = false) =>
        new("Scanner inbox", path, subfolders, new[] { "PDF", "JPG", "PNG" }, pattern, 30, afterImport, "Processed", "Failed", maxRetries, 5, true);

    private async Task<FolderSource> AddAsync(FolderSourceSettings settings)
    {
        var source = FolderSource.Create(Tenant, settings, _clock.Now);
        await _sources.SaveAsync(source);
        return source;
    }

    private string Write(string name, int bytes = 2_000, TimeSpan? age = null, string? folder = null)
    {
        var path = Path.Combine(folder ?? _inbox, name);
        File.WriteAllBytes(path, new byte[bytes]);
        File.SetLastWriteTimeUtc(path, (_clock.Now - (age ?? TimeSpan.FromMinutes(5))).UtcDateTime);
        return path;
    }

    private async Task<IReadOnlyList<EmailActivity>> ActivityAsync() => (await _activity.ListAsync(Tenant, null, 1, 100)).Items;

    private async Task ScanAsync(FolderSource source, IOptions<FolderIntakeOptions>? options = null) =>
        await Processor(options).RunAsync((await _sources.GetAsync(Tenant, source.Id))!);

    [Fact]
    public async Task Settled_pdf_is_imported_and_moved_to_processed()
    {
        var source = await AddAsync(Settings(_inbox));
        Write("INV-001.pdf");

        await ScanAsync(source);

        Assert.Equal(new[] { "INV-001.pdf" }, _ingestor.Imported);
        Assert.False(File.Exists(Path.Combine(_inbox, "INV-001.pdf")));
        Assert.True(File.Exists(Path.Combine(_inbox, "Processed", "INV-001.pdf")));
        var row = Assert.Single(await ActivityAsync());
        Assert.Equal(EmailActivityResult.Imported, row.Result);
        Assert.Equal("INV-001.pdf", row.From);
        Assert.Equal(FolderIntakeProcessor.ActivitySubject, row.Subject);
        Assert.NotNull((await _sources.GetAsync(Tenant, source.Id))!.LastCheckedOn);
    }

    [Fact]
    public async Task File_still_being_written_waits_for_the_settle_time()
    {
        var source = await AddAsync(Settings(_inbox));
        Write("scan.pdf", age: TimeSpan.FromSeconds(5));

        await ScanAsync(source);

        Assert.Empty(_ingestor.Imported);
        Assert.True(File.Exists(Path.Combine(_inbox, "scan.pdf")));
        Assert.Empty(await ActivityAsync());
    }

    [Fact]
    public async Task Same_name_in_processed_gets_a_number()
    {
        var source = await AddAsync(Settings(_inbox));
        Directory.CreateDirectory(Path.Combine(_inbox, "Processed"));
        File.WriteAllBytes(Path.Combine(_inbox, "Processed", "scan.pdf"), new byte[10]);
        Write("scan.pdf");

        await ScanAsync(source);

        Assert.True(File.Exists(Path.Combine(_inbox, "Processed", "scan (2).pdf")));
    }

    [Fact]
    public async Task Delete_mode_removes_the_file_after_import()
    {
        var source = await AddAsync(Settings(_inbox, FolderAfterImport.Delete));
        Write("photo.jpg");

        await ScanAsync(source);

        Assert.Equal(new[] { "photo.jpg" }, _ingestor.Imported);
        Assert.False(File.Exists(Path.Combine(_inbox, "photo.jpg")));
        Assert.False(Directory.Exists(Path.Combine(_inbox, "Processed")));
    }

    [Fact]
    public async Task Other_types_and_pattern_misses_are_skipped_once_and_left_in_place()
    {
        var source = await AddAsync(Settings(_inbox, pattern: "INV_*"));
        Write("notes.docx");
        Write("scan.pdf");

        await ScanAsync(source);
        await ScanAsync(source);

        Assert.Empty(_ingestor.Imported);
        Assert.True(File.Exists(Path.Combine(_inbox, "notes.docx")));
        Assert.True(File.Exists(Path.Combine(_inbox, "scan.pdf")));
        var rows = await ActivityAsync();
        Assert.Equal(2, rows.Count);
        Assert.All(rows, r => Assert.Equal(EmailActivityResult.Skipped, r.Result));
    }

    [Fact]
    public async Task Temporary_files_are_ignored_silently()
    {
        var source = await AddAsync(Settings(_inbox));
        Write("~$draft.pdf");
        Write("scan.pdf.part");
        Write("download.crdownload");

        await ScanAsync(source);

        Assert.Empty(_ingestor.Imported);
        Assert.Empty(await ActivityAsync());
    }

    [Fact]
    public async Task Empty_and_oversized_files_go_to_failed()
    {
        var source = await AddAsync(Settings(_inbox));
        Write("empty.pdf", bytes: 0);
        Write("huge.png", bytes: 2 * 1024 * 1024);

        await ScanAsync(source);

        Assert.Empty(_ingestor.Imported);
        Assert.True(File.Exists(Path.Combine(_inbox, "Failed", "empty.pdf")));
        Assert.True(File.Exists(Path.Combine(_inbox, "Failed", "huge.png")));
        Assert.All(await ActivityAsync(), r => Assert.Equal(EmailActivityResult.Failed, r.Result));
    }

    [Fact]
    public async Task Import_failure_retries_then_moves_to_failed()
    {
        var source = await AddAsync(Settings(_inbox, maxRetries: 3));
        Write("bad.pdf");
        _ingestor.Failing.Add("bad.pdf");

        await ScanAsync(source);
        await ScanAsync(source);
        Assert.True(File.Exists(Path.Combine(_inbox, "bad.pdf")));

        await ScanAsync(source);

        Assert.False(File.Exists(Path.Combine(_inbox, "bad.pdf")));
        Assert.True(File.Exists(Path.Combine(_inbox, "Failed", "bad.pdf")));
        Assert.Contains("Moved to Failed", (await ActivityAsync())[0].Detail);
    }

    [Fact]
    public async Task Subfolders_are_scanned_only_when_asked_and_processed_is_never_rescanned()
    {
        var nested = Path.Combine(_inbox, "2026");
        Directory.CreateDirectory(nested);
        var source = await AddAsync(Settings(_inbox, subfolders: true));
        Write("top.pdf");
        Write("deep.pdf", folder: nested);

        await ScanAsync(source);
        await ScanAsync(source);

        Assert.Equal(2, _ingestor.Imported.Count);
        Assert.Contains("deep.pdf", _ingestor.Imported);
    }

    [Fact]
    public async Task Missing_folder_needs_attention()
    {
        var source = await AddAsync(Settings(_inbox));
        Directory.Delete(_inbox, recursive: true);

        await ScanAsync(source);

        var stored = (await _sources.GetAsync(Tenant, source.Id))!;
        Assert.Equal(FolderSourceStatus.NeedsAttention, stored.Status);
        Assert.Contains("Folder not found", stored.ConnectionError);
        Assert.False(stored.IsDue(_clock.Now.AddHours(1)));
    }

    [Fact]
    public async Task Folder_outside_the_allowed_roots_is_never_read()
    {
        var other = Path.Combine(_root, "Other");
        Directory.CreateDirectory(other);
        var source = await AddAsync(Settings(_inbox));
        Write("scan.pdf");

        await ScanAsync(source, Options(other));

        Assert.Empty(_ingestor.Imported);
        Assert.Contains("outside the allowed folders", (await _sources.GetAsync(Tenant, source.Id))!.ConnectionError);
    }

    [Fact]
    public async Task Service_creates_a_folder_inside_the_roots_and_rejects_others()
    {
        var service = Service();
        var created = await service.CreateAsync(new FolderSourceRequest { Name = "Scanner", Path = _inbox, FileTypes = new[] { "PDF" } });
        Assert.Equal("Active", created.Status);

        var outside = await Assert.ThrowsAsync<FolderSourceValidationException>(() =>
            Service(Options(Path.Combine(_root, "Other"))).CreateAsync(new FolderSourceRequest { Name = "x", Path = _inbox, FileTypes = new[] { "PDF" } }));
        Assert.Equal("path", outside.Errors[0].Field);

        var duplicate = await Assert.ThrowsAsync<FolderSourceValidationException>(() =>
            service.CreateAsync(new FolderSourceRequest { Name = "Again", Path = _inbox + Path.DirectorySeparatorChar, FileTypes = new[] { "PDF" } }));
        Assert.Contains("already watched", duplicate.Errors[0].Message);

        var missing = await Assert.ThrowsAsync<FolderSourceValidationException>(() =>
            service.CreateAsync(new FolderSourceRequest { Name = "Gone", Path = Path.Combine(_root, "Nope"), FileTypes = new[] { "PDF" } }));
        Assert.Contains("not found", missing.Errors[0].Message);
    }

    [Fact]
    public async Task Service_rejects_unsupported_types_and_bad_folder_names()
    {
        var error = await Assert.ThrowsAsync<FolderSourceValidationException>(() => Service().CreateAsync(new FolderSourceRequest
        {
            Name = "Scanner", Path = _inbox, FileTypes = new[] { "TIFF" }, ProcessedFolder = "a\\b", FailedFolder = "Failed"
        }));
        Assert.Contains(error.Errors, e => e.Field == "fileTypes");
        Assert.Contains(error.Errors, e => e.Field == "processedFolder");
    }

    [Fact]
    public async Task Test_reports_checks_and_waiting_files_without_touching_them()
    {
        Write("a.pdf");
        Write("b.txt");

        var result = await Service().TestAsync(new FolderSourceRequest { Name = "Scanner", Path = _inbox, FileTypes = new[] { "PDF" } });

        Assert.True(result.Succeeded);
        Assert.Contains(result.Checks, c => c.Name == "Files waiting" && c.Detail!.StartsWith("1 matching file"));
        Assert.True(File.Exists(Path.Combine(_inbox, "a.pdf")));
        Assert.Empty(_ingestor.Imported);
    }

    [Fact]
    public void Browse_lists_roots_then_subfolders()
    {
        var service = Service();
        var roots = service.Browse(null);
        Assert.Contains(roots.Folders, f => string.Equals(f.TrimEnd(Path.DirectorySeparatorChar), _root, StringComparison.OrdinalIgnoreCase));

        var children = service.Browse(_root);
        Assert.Contains(children.Folders, f => f.EndsWith("Invoices", StringComparison.OrdinalIgnoreCase));
        Assert.Null(children.Parent);

        Assert.Throws<FolderSourceValidationException>(() => service.Browse(Path.GetTempPath()));
    }

    [Fact]
    public async Task Check_again_clears_the_error_and_makes_the_folder_due()
    {
        var source = await AddAsync(Settings(_inbox));
        Directory.Delete(_inbox, recursive: true);
        await ScanAsync(source);
        Directory.CreateDirectory(_inbox);

        var dto = await Service().CheckAgainAsync(source.Id);

        Assert.Equal("Active", dto.Status);
        Assert.True((await _sources.GetAsync(Tenant, source.Id))!.IsDue(_clock.Now));
    }

    [Theory]
    [InlineData("~$report.pdf", true)]
    [InlineData(".hidden.pdf", true)]
    [InlineData("scan.pdf.tmp", true)]
    [InlineData("scan.part", true)]
    [InlineData("scan.pdf", false)]
    public void Temporary_names(string name, bool expected) => Assert.Equal(expected, FolderIntakeRules.IsTemporary(name));

    [Theory]
    [InlineData("INV_001.pdf", "INV_*", true)]
    [InlineData("inv_001.PDF", "INV_*.pdf", true)]
    [InlineData("PO_001.pdf", "INV_*", false)]
    [InlineData("anything.png", null, true)]
    [InlineData("a1.pdf", "a?.pdf", true)]
    public void Name_patterns(string name, string? pattern, bool expected) => Assert.Equal(expected, FolderIntakeRules.MatchesPattern(name, pattern));

    [Theory]
    [InlineData("scan.pdf", "PDF")]
    [InlineData("photo.JPEG", "JPG")]
    [InlineData("photo.jpg", "JPG")]
    [InlineData("image.png", "PNG")]
    [InlineData("image.tiff", null)]
    public void File_types(string name, string? expected) => Assert.Equal(expected, FolderIntakeRules.TypeOf(name));

    [Fact]
    public void Network_shares_and_parent_segments_are_rejected()
    {
        Assert.Contains("Network shares", FolderIntakeRules.PathShapeError(@"\\server\scans"));
        Assert.NotNull(FolderIntakeRules.PathShapeError("relative\\folder"));
        Assert.NotNull(FolderIntakeRules.PathShapeError(Path.Combine(Path.GetTempPath(), "..", "x")));
    }
}
~~~~

### 2. CREATE `tests/BoldIdp.IntegrationTests/EmailSourcesApiTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **173 lines**.

~~~~csharp
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace BoldIdp.IntegrationTests;

/// <summary>S-009C API: AC-01, AC-02, AC-12, AC-13.</summary>
public sealed class EmailSourcesApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public EmailSourcesApiTests(WebApplicationFactory<Program> factory) => _factory = factory;

    private static object Gmail(string name = "Purchase orders", string account = "orders@example.com") => new
    {
        name,
        type = "Gmail",
        account,
        folder = "Inbox",
        allowedSenders = new[] { "*@fabrikam.example" },
        subjectContains = "PO",
        onlyUnread = true,
        ignoreInlineImages = true,
        afterImport = "MarkReadAndArchive",
        failedFolder = "Bold IDP - Failed",
        maxRetries = 3,
        pollIntervalMinutes = 15,
        enabled = true
    };

    private HttpRequestMessage Request(HttpMethod method, string url, object? body = null, string? permissions = null)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Add("X-User-Id", Guid.NewGuid().ToString());
        if (permissions is not null) request.Headers.Add("X-User-Permissions", permissions);
        if (body is not null) request.Content = JsonContent.Create(body);
        return request;
    }

    private static JsonElement Data(string json)
    {
        var root = JsonDocument.Parse(json).RootElement;
        return root.ValueKind == JsonValueKind.Object && root.TryGetProperty("data", out var d) && d.ValueKind != JsonValueKind.Null ? d : root;
    }

    private async Task<JsonElement> CreateAsync(object body)
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, "/api/v1/email-sources", body));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return Data(await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Create_Get_Pause_Resume_And_Delete()
    {
        var created = await CreateAsync(Gmail());
        var id = created.GetProperty("id").GetString();
        Assert.Equal("Active", created.GetProperty("status").GetString());
        Assert.Equal("Gmail", created.GetProperty("type").GetString());
        Assert.False(created.TryGetProperty("accessToken", out _));

        var client = _factory.CreateClient();
        var get = await client.SendAsync(Request(HttpMethod.Get, $"/api/v1/email-sources/{id}"));
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        Assert.DoesNotContain("fake-", await get.Content.ReadAsStringAsync());

        var paused = Data(await (await client.SendAsync(Request(HttpMethod.Post, $"/api/v1/email-sources/{id}/pause"))).Content.ReadAsStringAsync());
        Assert.Equal("Paused", paused.GetProperty("status").GetString());
        var resumed = Data(await (await client.SendAsync(Request(HttpMethod.Post, $"/api/v1/email-sources/{id}/resume"))).Content.ReadAsStringAsync());
        Assert.Equal("Active", resumed.GetProperty("status").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(Request(HttpMethod.Delete, $"/api/v1/email-sources/{id}"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.SendAsync(Request(HttpMethod.Get, $"/api/v1/email-sources/{id}"))).StatusCode);
    }

    [Fact]
    public async Task Invalid_Source_Returns_Field_Errors()
    {
        var body = new { name = "", type = "Gmail", account = "", onlyUnread = false, afterImport = "MarkReadAndArchive", failedFolder = "", maxRetries = 2, pollIntervalMinutes = 7 };
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, "/api/v1/email-sources", body));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        foreach (var field in new[] { "name", "account", "afterImport", "failedFolder", "maxRetries", "pollIntervalMinutes" })
        {
            Assert.Contains($"\"{field}\"", text);
        }
    }

    [Fact]
    public async Task Update_Keeps_Type_And_Validates()
    {
        var created = await CreateAsync(Gmail("Original", "update@example.com"));
        var id = created.GetProperty("id").GetString();
        var client = _factory.CreateClient();

        var ok = await client.SendAsync(Request(HttpMethod.Put, $"/api/v1/email-sources/{id}", Gmail("Renamed", "update@example.com")));
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal("Renamed", Data(await ok.Content.ReadAsStringAsync()).GetProperty("name").GetString());

        var changeType = new { name = "x", type = "Microsoft365", account = "update@example.com", mailboxAddress = "update@example.com", afterImport = "Move", importedFolder = "Processed", failedFolder = "Failed", maxRetries = 3, pollIntervalMinutes = 5 };
        Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(Request(HttpMethod.Put, $"/api/v1/email-sources/{id}", changeType))).StatusCode);
    }

    [Fact]
    public async Task Test_Connection_Reports_Each_Check()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, "/api/v1/email-sources/test",
            new { type = "Microsoft365", account = "ap@contoso.example", mailboxAddress = "ap@contoso.example", folder = "Inbox", afterImport = "MarkReadAndMove", importedFolder = "Processed", failedFolder = "Failed" }));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = Data(await response.Content.ReadAsStringAsync());
        Assert.True(data.GetProperty("succeeded").GetBoolean());
        Assert.True(data.GetProperty("checks").GetArrayLength() >= 4);
    }

    [Fact]
    public async Task Folders_Are_Listed_For_A_Signed_In_Account()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Get, "/api/v1/email-sources/folders?type=Gmail&account=folders@example.com"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("Inbox", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Read_Needs_Integrations_Read_And_Write_Needs_Integrations_Manage()
    {
        var client = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(Request(HttpMethod.Get, "/api/v1/email-sources", permissions: "Review.Read"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(Request(HttpMethod.Get, "/api/v1/email-sources", permissions: "Integrations.Read"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(Request(HttpMethod.Post, "/api/v1/email-sources", Gmail(), "Integrations.Read"))).StatusCode);
    }

    [Fact]
    public async Task Activity_Is_Paged()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Get, "/api/v1/email-sources/activity?page=1&pageSize=500"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(100, Data(await response.Content.ReadAsStringAsync()).GetProperty("pageSize").GetInt32());
    }

    [Fact]
    public async Task Simulated_Message_Is_Delivered_In_Development()
    {
        // WebApplicationFactory runs the host as Development, where appsettings.Development.json enables simulated mail.
        var created = await CreateAsync(Gmail("Sim", "sim@example.com"));
        var body = new { from = "orders@fabrikam.example", subject = "PO 1", attachments = new[] { new { fileName = "po.pdf", contentType = "application/pdf", contentBase64 = Convert.ToBase64String(new byte[] { 37, 80, 68, 70 }), isInline = false } } };
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, $"/api/v1/email-sources/{created.GetProperty("id").GetString()}/simulated-messages", body));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("messageId", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Settings_Report_Fake_Mode_And_Real_Sign_In_Is_Refused()
    {
        var client = _factory.CreateClient();
        var settings = Data(await (await client.SendAsync(Request(HttpMethod.Get, "/api/v1/email-sources/settings"))).Content.ReadAsStringAsync());
        Assert.Equal("Fake", settings.GetProperty("connectorMode").GetString());

        var start = await client.SendAsync(Request(HttpMethod.Post, "/api/v1/email-sources/oauth/google/start", new { clientOrigin = "http://localhost:5173" }));
        Assert.Equal(HttpStatusCode.BadRequest, start.StatusCode);
    }

    [Fact]
    public async Task Callback_With_Unknown_State_Shows_A_Failure_Page()
    {
        var response = await _factory.CreateClient().GetAsync("/api/v1/email-sources/oauth/google/callback?code=x&state=unknown");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("expired", await response.Content.ReadAsStringAsync());
    }
}
~~~~

### 3. CREATE `tests/BoldIdp.IntegrationTests/FolderSourcesApiTests.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **126 lines**.

~~~~csharp
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace BoldIdp.IntegrationTests;

/// <summary>S-009D API: AC-01, AC-02, AC-11.</summary>
public sealed class FolderSourcesApiTests : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "boldidp-folder-api", Guid.NewGuid().ToString("N"));
    private readonly WebApplicationFactory<Program> _factory;

    public FolderSourcesApiTests(WebApplicationFactory<Program> factory)
    {
        Directory.CreateDirectory(Path.Combine(_root, "Invoices"));
        _factory = factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?> { ["FolderIntake:AllowedRoots:0"] = _root })));
    }

    public void Dispose()
    {
        try
        {
            Directory.Delete(_root, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    private object Folder(string name = "Scanner inbox", string? path = null) => new
    {
        name,
        path = path ?? Path.Combine(_root, "Invoices"),
        includeSubfolders = false,
        fileTypes = new[] { "PDF", "JPG" },
        settleSeconds = 30,
        afterImport = "Move",
        processedFolder = "Processed",
        failedFolder = "Failed",
        maxRetries = 3,
        pollIntervalMinutes = 5,
        enabled = true
    };

    private static HttpRequestMessage Request(HttpMethod method, string url, object? body = null, string? permissions = null)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Add("X-User-Id", Guid.NewGuid().ToString());
        if (permissions is not null) request.Headers.Add("X-User-Permissions", permissions);
        if (body is not null) request.Content = JsonContent.Create(body);
        return request;
    }

    private static JsonElement Data(string json)
    {
        var root = JsonDocument.Parse(json).RootElement;
        return root.ValueKind == JsonValueKind.Object && root.TryGetProperty("data", out var d) && d.ValueKind != JsonValueKind.Null ? d : root;
    }

    [Fact]
    public async Task Settings_report_the_allowed_roots_and_types()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Get, "/api/v1/folder-sources/settings"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var settings = Data(await response.Content.ReadAsStringAsync());
        Assert.True(settings.GetProperty("enabled").GetBoolean());
        Assert.Equal(new[] { "PDF", "JPG", "PNG" }, settings.GetProperty("fileTypes").EnumerateArray().Select(e => e.GetString()).ToArray());
    }

    [Fact]
    public async Task Create_Get_Pause_Resume_CheckAgain_And_Delete()
    {
        var client = _factory.CreateClient();
        var create = await client.SendAsync(Request(HttpMethod.Post, "/api/v1/folder-sources", Folder()));
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = Data(await create.Content.ReadAsStringAsync());
        var id = created.GetProperty("id").GetString();
        Assert.Equal("Active", created.GetProperty("status").GetString());

        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(Request(HttpMethod.Get, $"/api/v1/folder-sources/{id}"))).StatusCode);

        var paused = Data(await (await client.SendAsync(Request(HttpMethod.Post, $"/api/v1/folder-sources/{id}/pause"))).Content.ReadAsStringAsync());
        Assert.Equal("Paused", paused.GetProperty("status").GetString());
        var resumed = Data(await (await client.SendAsync(Request(HttpMethod.Post, $"/api/v1/folder-sources/{id}/resume"))).Content.ReadAsStringAsync());
        Assert.Equal("Active", resumed.GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(Request(HttpMethod.Post, $"/api/v1/folder-sources/{id}/check-again"))).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(Request(HttpMethod.Delete, $"/api/v1/folder-sources/{id}"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.SendAsync(Request(HttpMethod.Get, $"/api/v1/folder-sources/{id}"))).StatusCode);
    }

    [Fact]
    public async Task Folder_outside_the_allowed_roots_returns_field_error()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, "/api/v1/folder-sources", Folder(path: Path.GetTempPath())));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal("path", body.GetProperty("errors")[0].GetProperty("field").GetString());
    }

    [Fact]
    public async Task Test_and_browse_work_inside_the_roots()
    {
        var client = _factory.CreateClient();
        var test = Data(await (await client.SendAsync(Request(HttpMethod.Post, "/api/v1/folder-sources/test", Folder()))).Content.ReadAsStringAsync());
        Assert.True(test.GetProperty("succeeded").GetBoolean());

        var browse = await client.SendAsync(Request(HttpMethod.Get, $"/api/v1/folder-sources/browse?path={Uri.EscapeDataString(_root)}"));
        Assert.Equal(HttpStatusCode.OK, browse.StatusCode);
        Assert.Contains("Invoices", await browse.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(Request(HttpMethod.Get, "/api/v1/source-activity"))).StatusCode);
    }

    [Fact]
    public async Task Read_only_users_cannot_change_folders()
    {
        var response = await _factory.CreateClient().SendAsync(Request(HttpMethod.Post, "/api/v1/folder-sources", Folder(), permissions: "Integrations.Read"));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
~~~~

---

When every file above is done, continue with Part 10.
