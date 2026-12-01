# Email and folder intake implementation guide, server (bold-idp-server) — Part 7 of 10: Watched folder infrastructure and both API controllers

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Local file system access, folder repositories, `EmailSourcesController` and `FolderSourcesController`.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Infrastructure/FolderIntake/PhysicalFolderFileSystem.cs` | CREATE | 150 |
| 2 | `src/BoldIdp.Infrastructure/FolderIntake/FolderSourceRepositories.cs` | CREATE | 62 |
| 3 | `src/BoldIdp.Api/Controllers/EmailSourcesController.cs` | CREATE | 279 |
| 4 | `src/BoldIdp.Api/Controllers/FolderSourcesController.cs` | CREATE | 161 |

---

### 1. CREATE `src/BoldIdp.Infrastructure/FolderIntake/PhysicalFolderFileSystem.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **150 lines**.

~~~~csharp
using BoldIdp.Application.FolderIntake;

namespace BoldIdp.Infrastructure.FolderIntake;

/// <summary>Local disk access for watched folders (S-009D §4). Runs as the server's own account.</summary>
public sealed class PhysicalFolderFileSystem : IFolderFileSystem
{
    public bool DirectoryExists(string path) => Directory.Exists(path);

    public bool IsReparsePoint(string path)
    {
        try
        {
            return Directory.Exists(path) && new DirectoryInfo(path).Attributes.HasFlag(FileAttributes.ReparsePoint);
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            return false;
        }
    }

    public IReadOnlyList<FolderFileInfo> ListFiles(string folder, bool recursive, IReadOnlyCollection<string> excludedFolders)
    {
        var result = new List<FolderFileInfo>();
        var pending = new Stack<string>();
        pending.Push(folder);
        while (pending.Count > 0)
        {
            var current = pending.Pop();
            var info = new DirectoryInfo(current);
            FileInfo[] files;
            DirectoryInfo[] children;
            try
            {
                files = info.GetFiles();
                children = recursive ? info.GetDirectories() : Array.Empty<DirectoryInfo>();
            }
            catch (Exception ex) when (current != folder && ex is UnauthorizedAccessException or IOException)
            {
                continue; // an unreadable subfolder must not stop the whole folder
            }

            foreach (var file in files)
            {
                if (file.Attributes.HasFlag(FileAttributes.ReparsePoint))
                {
                    continue;
                }

                result.Add(new FolderFileInfo(
                    file.FullName,
                    file.Name,
                    file.Length,
                    new DateTimeOffset(file.LastWriteTimeUtc, TimeSpan.Zero),
                    file.Attributes.HasFlag(FileAttributes.Hidden) || file.Attributes.HasFlag(FileAttributes.System)));
            }

            foreach (var child in children)
            {
                // Linked folders could lead outside the allowed roots; Processed/Failed hold finished files.
                if (child.Attributes.HasFlag(FileAttributes.ReparsePoint) || child.Attributes.HasFlag(FileAttributes.Hidden)
                    || excludedFolders.Any(e => string.Equals(Trim(e), Trim(child.FullName), StringComparison.OrdinalIgnoreCase)))
                {
                    continue;
                }

                pending.Push(child.FullName);
            }
        }

        return result;
    }

    public IReadOnlyList<string> ListDirectories(string folder) =>
        new DirectoryInfo(folder).EnumerateDirectories().Where(d => !d.Attributes.HasFlag(FileAttributes.Hidden)).Select(d => d.FullName).ToArray();

    public async Task<byte[]?> TryReadExclusiveAsync(string path, CancellationToken cancellationToken = default)
    {
        try
        {
            await using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.None, 81920, useAsync: true);
            var buffer = new byte[stream.Length];
            var read = 0;
            while (read < buffer.Length)
            {
                var n = await stream.ReadAsync(buffer.AsMemory(read), cancellationToken);
                if (n == 0)
                {
                    break;
                }

                read += n;
            }

            return read == buffer.Length ? buffer : buffer[..read];
        }
        catch (IOException ex) when (ex is not FileNotFoundException and not DirectoryNotFoundException)
        {
            return null; // sharing violation: another program still has the file open
        }
    }

    public void EnsureDirectory(string path) => Directory.CreateDirectory(path);

    public string MoveToFolder(string file, string folder)
    {
        Directory.CreateDirectory(folder);
        var name = Path.GetFileNameWithoutExtension(file);
        var extension = Path.GetExtension(file);
        var target = Path.Combine(folder, name + extension);
        for (var n = 2; File.Exists(target); n++)
        {
            target = Path.Combine(folder, $"{name} ({n}){extension}");
        }

        File.Move(file, target, overwrite: false);
        return target;
    }

    public void Delete(string file) => File.Delete(file);

    public bool CanWrite(string folder)
    {
        var probe = Path.Combine(folder, $".boldidp-{Guid.NewGuid():N}.tmp");
        try
        {
            using (File.Create(probe, 1, FileOptions.DeleteOnClose))
            {
            }

            return true;
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            return false;
        }
        finally
        {
            try
            {
                if (File.Exists(probe)) File.Delete(probe);
            }
            catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
            {
            }
        }
    }

    private static string Trim(string path) => path.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
}
~~~~

### 2. CREATE `src/BoldIdp.Infrastructure/FolderIntake/FolderSourceRepositories.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **62 lines**.

~~~~csharp
using System.Collections.Concurrent;
using BoldIdp.Application.FolderIntake;
using BoldIdp.Domain.FolderIntake;
using BoldIdp.Infrastructure.EmailIntake;

namespace BoldIdp.Infrastructure.FolderIntake;

/// <summary>Keeps snapshots, so a folder being scanned and one being edited are never the same object.</summary>
public sealed class InMemoryFolderSourceRepository : IFolderSourceRepository
{
    private readonly ConcurrentDictionary<Guid, FolderSourceSnapshot> _sources = new();

    public Task SaveAsync(FolderSource source, CancellationToken cancellationToken = default)
    {
        _sources[source.Id] = source.ToSnapshot();
        return Task.CompletedTask;
    }

    public Task<FolderSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_sources.TryGetValue(sourceId, out var s) && s.TenantId == tenantId ? FolderSource.FromSnapshot(s) : null);

    public Task<IReadOnlyList<FolderSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<FolderSource>>(_sources.Values.Where(s => s.TenantId == tenantId).OrderBy(s => s.CreatedOn).Select(FolderSource.FromSnapshot).ToArray());

    public Task<IReadOnlyList<FolderSource>> ListAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<FolderSource>>(_sources.Values.OrderBy(s => s.CreatedOn).Select(FolderSource.FromSnapshot).ToArray());

    public Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_sources.TryGetValue(sourceId, out var s) && s.TenantId == tenantId && _sources.TryRemove(sourceId, out _));
}

/// <summary>Watched folders saved in <c>{storage}/folder-sources.json</c>, next to the email sources.</summary>
public sealed class FileFolderSourceRepository : IFolderSourceRepository
{
    private readonly JsonFileList<FolderSourceSnapshot> _file;

    public FileFolderSourceRepository(EmailIntakeStoragePaths paths) =>
        _file = new JsonFileList<FolderSourceSnapshot>(Path.Combine(paths.Root, "folder-sources.json"));

    public Task SaveAsync(FolderSource source, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items =>
        {
            items.RemoveAll(s => s.Id == source.Id);
            items.Add(source.ToSnapshot());
            return true;
        }, cancellationToken);

    public async Task<FolderSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default)
    {
        var snapshot = (await _file.ReadAsync(cancellationToken)).FirstOrDefault(s => s.Id == sourceId && s.TenantId == tenantId);
        return snapshot is null ? null : FolderSource.FromSnapshot(snapshot);
    }

    public async Task<IReadOnlyList<FolderSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).Where(s => s.TenantId == tenantId).OrderBy(s => s.CreatedOn).Select(FolderSource.FromSnapshot).ToArray();

    public async Task<IReadOnlyList<FolderSource>> ListAllAsync(CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).OrderBy(s => s.CreatedOn).Select(FolderSource.FromSnapshot).ToArray();

    public Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items => items.RemoveAll(s => s.Id == sourceId && s.TenantId == tenantId) > 0, cancellationToken);
}
~~~~

### 3. CREATE `src/BoldIdp.Api/Controllers/EmailSourcesController.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **279 lines**.

~~~~csharp
using Asp.Versioning;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Infrastructure.EmailIntake;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace BoldIdp.Api.Controllers;

/// <summary>Email sources (S-009C §5): Microsoft 365 and Gmail mailboxes whose attachments are imported. Single tenant (ST-001).</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/email-sources")]
[Produces("application/json", "application/problem+json")]
public sealed class EmailSourcesController : ControllerBase
{
    private readonly EmailSourceService _service;
    private readonly MailboxOAuthService _oauth;
    private readonly IConfiguration _configuration;

    public EmailSourcesController(EmailSourceService service, MailboxOAuthService oauth, IConfiguration configuration)
    {
        _service = service;
        _oauth = oauth;
        _configuration = configuration;
    }

    private static readonly JsonSerializerOptions CallbackJson = new(JsonSerializerDefaults.Web) { Encoder = JavaScriptEncoder.Default };

    /// <summary>Whether sign-in is real (Live) or simulated (Fake), and which providers are configured.</summary>
    [HttpGet("settings", Name = "GetEmailIntakeSettings")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(EmailIntakeSettingsDto), StatusCodes.Status200OK)]
    public ActionResult<EmailIntakeSettingsDto> Settings() =>
        Ok(new EmailIntakeSettingsDto(_oauth.IsLive ? EmailIntakeOptions.LiveMode : EmailIntakeOptions.FakeMode, _oauth.ProviderStatus(), _oauth.ReadOnlyProviders()));

    /// <summary>Starts a popup sign-in. Returns the Microsoft or Google URL to open and the state to poll.</summary>
    [HttpPost("oauth/{provider}/start", Name = "StartEmailSignIn")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(OAuthStartResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public ActionResult<OAuthStartResult> StartSignIn([FromRoute] string provider, [FromBody] OAuthStartRequest request)
    {
        try
        {
            var allowed = (_configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>()).Select(o => o.Trim().TrimEnd('/')).ToArray();
            return Ok(_oauth.Start(provider, request.ClientOrigin, allowed));
        }
        catch (OAuthSignInException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest, title: "SignInUnavailable");
        }
    }

    /// <summary>
    /// Microsoft or Google redirects the popup here. Stores the connection, then tells the opener (postMessage to the client origin)
    /// and closes. Anonymous because the provider redirect carries no API headers; the single-use state protects it.
    /// </summary>
    [HttpGet("oauth/{provider}/callback", Name = "EmailSignInCallback")]
    [AllowAnonymous]
    [ApiExplorerSettings(IgnoreApi = true)]
    public async Task<ContentResult> SignInCallback([FromRoute] string provider, [FromQuery] string? code, [FromQuery] string? state, [FromQuery] string? error, [FromQuery(Name = "error_description")] string? errorDescription, CancellationToken cancellationToken)
    {
        var (result, origin) = await _oauth.HandleCallbackAsync(provider, code, state, error, errorDescription, cancellationToken);
        var payload = JsonSerializer.Serialize(new { type = "bold-idp-email-sign-in", state, status = result.Status, connectionId = result.ConnectionId, account = result.Account, error = result.Error }, CallbackJson);
        var target = JsonSerializer.Serialize(origin ?? string.Empty, CallbackJson);
        var text = HtmlEncoder.Default.Encode(result.Status == "Completed" ? $"Signed in as {result.Account}. You can close this window." : result.Error ?? "Sign-in failed.");
        Response.Headers["Cache-Control"] = "no-store";
        Response.Headers["Content-Security-Policy"] = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'";
        var html = "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Bold IDP sign-in</title>"
            + "<style>body{font-family:Segoe UI,Roboto,sans-serif;padding:32px;color:#0e1a2b}</style></head><body><p>" + text + "</p>"
            + "<script>(function(){var p=" + payload + ",o=" + target + ";try{if(window.opener&&o){window.opener.postMessage(p,o);}}catch(e){}setTimeout(function(){window.close();},400);})();</script>"
            + "</body></html>";
        return Content(html, "text/html; charset=utf-8");
    }

    /// <summary>The client polls this while the popup is open (works even when the browser cuts the popup's link to the opener).</summary>
    [HttpGet("oauth/result", Name = "GetEmailSignInResult")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(OAuthSignInResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public ActionResult<OAuthSignInResult> SignInResult([FromQuery] string state)
    {
        var result = string.IsNullOrWhiteSpace(state) ? null : _oauth.GetResult(state);
        return result is null ? Problem("The sign-in expired or is unknown.", statusCode: StatusCodes.Status404NotFound, title: "SignInNotFound") : Ok(result);
    }

    [HttpGet(Name = "GetEmailSources")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(IReadOnlyList<EmailSourceDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EmailSourceDto>>> List(CancellationToken cancellationToken) =>
        Ok(await _service.ListAsync(cancellationToken));

    [HttpGet("{id:guid}", Name = "GetEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<EmailSourceDto>> Get([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.GetAsync(id, cancellationToken));

    [HttpPost(Name = "CreateEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<EmailSourceDto>> Create([FromBody] EmailSourceRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var created = await _service.CreateAsync(request, cancellationToken);
            return CreatedAtRoute("GetEmailSource", new { id = created.Id, version = "1.0" }, created);
        }
        catch (EmailSourceValidationException ex)
        {
            return Invalid(ex);
        }
    }

    [HttpPut("{id:guid}", Name = "UpdateEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<EmailSourceDto>> Update([FromRoute] Guid id, [FromBody] EmailSourceRequest request, CancellationToken cancellationToken) =>
        Run(() => _service.UpdateAsync(id, request, cancellationToken));

    /// <summary>Stops importing and removes the saved sign-in. Imported documents and the mailbox are not changed.</summary>
    [HttpDelete("{id:guid}", Name = "DeleteEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            await _service.DeleteAsync(id, cancellationToken);
            return NoContent();
        }
        catch (EmailSourceNotFoundException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status404NotFound, title: "EmailSourceNotFound");
        }
    }

    [HttpPost("{id:guid}/pause", Name = "PauseEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<EmailSourceDto>> Pause([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.PauseAsync(id, cancellationToken));

    [HttpPost("{id:guid}/resume", Name = "ResumeEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<EmailSourceDto>> Resume([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.ResumeAsync(id, cancellationToken));

    /// <summary>Sign in again after the connection failed. Clears the error so polling restarts.</summary>
    [HttpPost("{id:guid}/reconnect", Name = "ReconnectEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<EmailSourceDto>> Reconnect([FromRoute] Guid id, [FromBody] ReconnectEmailSourceRequest request, CancellationToken cancellationToken) =>
        Run(() => _service.ReconnectAsync(id, request.Account, request.ConnectionId, cancellationToken));

    /// <summary>Checks sign-in, mailbox access and folders for a source that is being added or edited.</summary>
    [HttpPost("test", Name = "TestEmailSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(EmailConnectionTestResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<EmailConnectionTestResultDto>> Test([FromBody] EmailSourceRequest request, CancellationToken cancellationToken) =>
        Ok(await _service.TestAsync(request, cancellationToken));

    /// <summary>Folders (Microsoft 365) or labels (Gmail) of a signed-in account.</summary>
    [HttpGet("folders", Name = "GetEmailSourceFolders")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<string>>> Folders([FromQuery] string type, [FromQuery] string? account, [FromQuery] Guid? connectionId, [FromQuery] string? mailbox, CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await _service.ListFoldersAsync(type, account, connectionId, mailbox, cancellationToken));
        }
        catch (EmailSourceValidationException ex)
        {
            return Invalid(ex);
        }
        catch (Exception ex) when (ex is MailboxAuthenticationException or MailboxAccessException or MailboxTransientException)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest, title: "MailboxUnavailable");
        }
    }

    /// <summary>Email activity, newest first. Page size is capped at 100.</summary>
    [HttpGet("activity", Name = "GetEmailActivity")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(EmailActivityPageDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<EmailActivityPageDto>> Activity([FromQuery] Guid? sourceId, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken cancellationToken = default) =>
        Ok(await _service.ListActivityAsync(sourceId, page, pageSize, cancellationToken));

    /// <summary>Development only: puts a message in the fake mailbox of a source. 404 unless EmailIntake:AllowSimulatedMail is true.</summary>
    [HttpPost("{id:guid}/simulated-messages", Name = "SimulateEmailMessage")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ApiExplorerSettings(IgnoreApi = true)]
    public async Task<IActionResult> Simulate([FromRoute] Guid id, [FromBody] SimulatedMessageRequest request, [FromServices] IOptions<EmailIntakeOptions> options, [FromServices] TimeProvider clock, CancellationToken cancellationToken)
    {
        // The fake mailbox exists only in Fake mode; Live mode never accepts simulated mail.
        var store = HttpContext.RequestServices.GetService<FakeMailboxStore>();
        if (!options.Value.AllowSimulatedMail || store is null)
        {
            return NotFound();
        }

        EmailSourceDto source;
        try
        {
            source = await _service.GetAsync(id, cancellationToken);
        }
        catch (EmailSourceNotFoundException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status404NotFound, title: "EmailSourceNotFound");
        }

        var attachments = new List<MailAttachment>();
        foreach (var a in request.Attachments ?? Array.Empty<SimulatedAttachment>())
        {
            byte[] bytes;
            try
            {
                bytes = Convert.FromBase64String(a.ContentBase64 ?? string.Empty);
            }
            catch (FormatException)
            {
                return Problem($"Attachment '{a.FileName}' is not valid base64.", statusCode: StatusCodes.Status400BadRequest, title: "InvalidAttachment");
            }

            attachments.Add(new MailAttachment(a.FileName ?? "attachment", a.ContentType ?? "application/octet-stream", bytes, a.IsInline));
        }

        var type = Enum.Parse<EmailSourceType>(source.Type);
        var mailbox = type == EmailSourceType.Microsoft365 && !string.IsNullOrWhiteSpace(source.MailboxAddress) ? source.MailboxAddress! : source.Account;
        var messageId = store.Deliver(type, mailbox, source.Folder, request.From, request.Subject, attachments, clock.GetUtcNow());
        return Ok(new { messageId });
    }

    private async Task<ActionResult<T>> Run<T>(Func<Task<T>> action)
    {
        try
        {
            return Ok(await action());
        }
        catch (EmailSourceNotFoundException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status404NotFound, title: "EmailSourceNotFound");
        }
        catch (EmailSourceValidationException ex)
        {
            return Invalid(ex);
        }
    }

    /// <summary>400 problem+json with errors[{field,message}], the shape the client reads (describeErrorBody).</summary>
    private ObjectResult Invalid(EmailSourceValidationException ex)
    {
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "EmailSourceInvalid",
            Detail = ex.Message,
            Instance = HttpContext?.Request.Path.Value
        };
        problem.Extensions["errors"] = ex.Errors.Select(e => new { field = e.Field, message = e.Message }).ToArray();
        return new ObjectResult(problem) { StatusCode = StatusCodes.Status400BadRequest, ContentTypes = { "application/problem+json" } };
    }
}
~~~~

### 4. CREATE `src/BoldIdp.Api/Controllers/FolderSourcesController.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **161 lines**.

~~~~csharp
using Asp.Versioning;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Application.FolderIntake;
using BoldIdp.Domain.FolderIntake;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BoldIdp.Api.Controllers;

/// <summary>Watched folders (S-009D §5): local server folders whose PDF, JPG and PNG files are imported. Single tenant (ST-001).</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/folder-sources")]
[Produces("application/json", "application/problem+json")]
public sealed class FolderSourcesController : ControllerBase
{
    private readonly FolderSourceService _service;

    public FolderSourcesController(FolderSourceService service) => _service = service;

    /// <summary>Whether watched folders are configured, the allowed roots, file types and size limit.</summary>
    [HttpGet("settings", Name = "GetFolderIntakeSettings")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(FolderIntakeSettingsDto), StatusCodes.Status200OK)]
    public ActionResult<FolderIntakeSettingsDto> Settings() => Ok(_service.GetSettings());

    [HttpGet(Name = "GetFolderSources")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(IReadOnlyList<FolderSourceDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<FolderSourceDto>>> List(CancellationToken cancellationToken) =>
        Ok(await _service.ListAsync(cancellationToken));

    [HttpGet("{id:guid}", Name = "GetFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<FolderSourceDto>> Get([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.GetAsync(id, cancellationToken));

    [HttpPost(Name = "CreateFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<FolderSourceDto>> Create([FromBody] FolderSourceRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var created = await _service.CreateAsync(request, cancellationToken);
            return CreatedAtRoute("GetFolderSource", new { id = created.Id, version = "1.0" }, created);
        }
        catch (FolderSourceValidationException ex)
        {
            return Invalid(ex);
        }
    }

    [HttpPut("{id:guid}", Name = "UpdateFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<FolderSourceDto>> Update([FromRoute] Guid id, [FromBody] FolderSourceRequest request, CancellationToken cancellationToken) =>
        Run(() => _service.UpdateAsync(id, request, cancellationToken));

    /// <summary>Stops watching. Files in the folder and imported documents are not changed.</summary>
    [HttpDelete("{id:guid}", Name = "DeleteFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            await _service.DeleteAsync(id, cancellationToken);
            return NoContent();
        }
        catch (FolderSourceNotFoundException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status404NotFound, title: "FolderSourceNotFound");
        }
    }

    [HttpPost("{id:guid}/pause", Name = "PauseFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<FolderSourceDto>> Pause([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.PauseAsync(id, cancellationToken));

    [HttpPost("{id:guid}/resume", Name = "ResumeFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<FolderSourceDto>> Resume([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.ResumeAsync(id, cancellationToken));

    /// <summary>Clears "Needs attention"; the folder is scanned again within the next tick.</summary>
    [HttpPost("{id:guid}/check-again", Name = "CheckFolderSourceAgain")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderSourceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public Task<ActionResult<FolderSourceDto>> CheckAgain([FromRoute] Guid id, CancellationToken cancellationToken) =>
        Run(() => _service.CheckAgainAsync(id, cancellationToken));

    /// <summary>Checks a folder before saving. Never moves, reads or imports files.</summary>
    [HttpPost("test", Name = "TestFolderSource")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderTestResultDto), StatusCodes.Status200OK)]
    public Task<ActionResult<FolderTestResultDto>> Test([FromBody] FolderSourceRequest request, CancellationToken cancellationToken) =>
        Run(() => _service.TestAsync(request, cancellationToken));

    /// <summary>Folder picker: subfolders of <paramref name="path"/>, or the allowed roots when no path is given.</summary>
    [HttpGet("browse", Name = "BrowseFolderSources")]
    [Authorize(Policy = EmailIntakePermissions.Manage)]
    [ProducesResponseType(typeof(FolderBrowseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public Task<ActionResult<FolderBrowseDto>> Browse([FromQuery] string? path) =>
        Run(() => Task.FromResult(_service.Browse(path)));

    /// <summary>Source activity for email and folder sources, newest first. Page size is capped at 100.</summary>
    [HttpGet("~/api/v{version:apiVersion}/source-activity", Name = "GetSourceActivity")]
    [Authorize(Policy = EmailIntakePermissions.Read)]
    [ProducesResponseType(typeof(EmailActivityPageDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<EmailActivityPageDto>> Activity(
        [FromServices] EmailSourceService activity,
        [FromQuery] Guid? sourceId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken cancellationToken = default) =>
        Ok(await activity.ListActivityAsync(sourceId, page, pageSize, cancellationToken));

    private async Task<ActionResult<T>> Run<T>(Func<Task<T>> action)
    {
        try
        {
            return Ok(await action());
        }
        catch (FolderSourceNotFoundException ex)
        {
            return Problem(ex.Message, statusCode: StatusCodes.Status404NotFound, title: "FolderSourceNotFound");
        }
        catch (FolderSourceValidationException ex)
        {
            return Invalid(ex);
        }
    }

    /// <summary>400 problem+json with errors[{field,message}], the shape the client reads.</summary>
    private ObjectResult Invalid(FolderSourceValidationException ex)
    {
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "FolderSourceInvalid",
            Detail = ex.Message,
            Instance = HttpContext?.Request.Path.Value
        };
        problem.Extensions["errors"] = ex.Errors.Select(e => new { field = e.Field, message = e.Message }).ToArray();
        return new ObjectResult(problem) { StatusCode = StatusCodes.Status400BadRequest, ContentTypes = { "application/problem+json" } };
    }
}
~~~~

---

When every file above is done, continue with Part 8.
