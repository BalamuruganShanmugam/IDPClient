# Email and folder intake implementation guide, server (bold-idp-server) — Part 2 of 10: Email intake application layer (contracts, processor, registration)

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Abstractions, DTOs, the polling processor and scheduler, and the dependency-injection registration for email intake.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Application/EmailIntake/EmailIntakeAbstractions.cs` | CREATE | 201 |
| 2 | `src/BoldIdp.Application/EmailIntake/EmailSourceContracts.cs` | CREATE | 115 |
| 3 | `src/BoldIdp.Application/EmailIntake/EmailIntakeProcessor.cs` | CREATE | 403 |
| 4 | `src/BoldIdp.Application/EmailIntake/EmailIntakeRegistration.cs` | CREATE | 141 |

---

### 1. CREATE `src/BoldIdp.Application/EmailIntake/EmailIntakeAbstractions.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **201 lines**.

~~~~csharp
using BoldIdp.Domain.EmailIntake;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Access to a signed-in mailbox. Never logged and never returned by the API (S-009C §6).</summary>
public sealed record MailboxCredential(string Account, string AccessToken)
{
    public override string ToString() => $"MailboxCredential({Account})";
}

public sealed record MailAttachment(string FileName, string ContentType, byte[] Content, bool IsInline = false)
{
    public override string ToString() => $"MailAttachment({FileName}, {Content.Length} bytes)";
}

public sealed record MailMessage(string Id, string From, string Subject, DateTimeOffset ReceivedOn, bool IsRead, IReadOnlyList<MailAttachment> Attachments);

/// <summary>Sign-in failed or access was revoked. The source goes to NeedsAttention.</summary>
public sealed class MailboxAuthenticationException : Exception
{
    public MailboxAuthenticationException(string message) : base(message) { }
}

/// <summary>The mailbox or folder could not be read or changed.</summary>
public sealed class MailboxAccessException : Exception
{
    public MailboxAccessException(string message) : base(message) { }
}

/// <summary>Throttling or a temporary provider outage. The poll stops and runs again at the next interval; the source stays Active.</summary>
public sealed class MailboxTransientException : Exception
{
    public MailboxTransientException(string message) : base(message) { }
}

/// <summary>Mailbox provider contract. One implementation per <see cref="EmailSourceType"/>.</summary>
public interface IMailboxConnector
{
    EmailSourceType Type { get; }

    Task<IReadOnlyList<string>> ListFoldersAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default);

    /// <summary>Runs the after-import action. Moves never delete permanently.</summary>
    Task ApplyAfterImportAsync(MailboxCredential credential, string mailbox, string folder, string messageId, AfterImportAction action, string? importedFolder, CancellationToken cancellationToken = default);

    Task MoveAsync(MailboxCredential credential, string mailbox, string fromFolder, string messageId, string toFolder, CancellationToken cancellationToken = default);

    /// <summary>Creates the folder (Microsoft 365) or label (Gmail) when it does not exist.</summary>
    Task EnsureFolderAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken = default);
}

/// <summary>
/// Gives the processor and the service a usable credential for a mailbox. The fake implementation accepts any account;
/// the live one loads the signed-in <see cref="MailboxConnection"/> and refreshes its access token (S-009C v1.1).
/// </summary>
public interface IMailboxAccess
{
    /// <summary>"Fake" or "Live".</summary>
    string Mode { get; }

    /// <summary>Credential for a mailbox that is being added or tested. Live mode needs <paramref name="connectionId"/>; fake mode needs <paramref name="account"/>.</summary>
    Task<MailboxCredential> ResolveAsync(Guid tenantId, EmailSourceType type, string? account, Guid? connectionId, CancellationToken cancellationToken = default);

    /// <summary>Credential for a saved source. Throws <see cref="MailboxAuthenticationException"/> when sign-in is missing or revoked.</summary>
    Task<MailboxCredential> GetCredentialAsync(EmailSource source, CancellationToken cancellationToken = default);

    /// <summary>Revokes and forgets a connection that is no longer used (source deleted or signed in with another account).</summary>
    Task ReleaseAsync(Guid tenantId, Guid? connectionId, CancellationToken cancellationToken = default);
}

/// <summary>A signed-in Microsoft or Gmail account. <see cref="RefreshToken"/> is a secret: encrypted at rest, never logged or returned.</summary>
public sealed record MailboxConnection(
    Guid Id,
    Guid TenantId,
    EmailSourceType Type,
    string Account,
    string RefreshToken,
    string Scopes,
    DateTimeOffset CreatedOn,
    DateTimeOffset? LastRefreshedOn)
{
    public override string ToString() => $"MailboxConnection({Id}, {Type}, {Account})";
}

public interface IMailboxConnectionStore
{
    Task SaveAsync(MailboxConnection connection, CancellationToken cancellationToken = default);

    Task<MailboxConnection?> GetAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<MailboxConnection>> ListAllAsync(CancellationToken cancellationToken = default);

    Task DeleteAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default);
}

public interface IEmailSourceRepository
{
    Task SaveAsync(EmailSource source, CancellationToken cancellationToken = default);

    Task<EmailSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<EmailSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default);

    /// <summary>Every source of every tenant, for the scheduler.</summary>
    Task<IReadOnlyList<EmailSource>> ListAllAsync(CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default);
}

public interface IEmailActivityRepository
{
    Task AddAsync(EmailActivity activity, CancellationToken cancellationToken = default);

    /// <summary>Newest first.</summary>
    Task<(IReadOnlyList<EmailActivity> Items, int Total)> ListAsync(Guid tenantId, Guid? sourceId, int page, int pageSize, CancellationToken cancellationToken = default);
}

/// <summary>Emails already handled by a "Leave in mailbox" source, kept across restarts so each email is imported once.</summary>
public interface IEmailImportLedger
{
    Task<bool> ContainsAsync(Guid sourceId, string messageId, CancellationToken cancellationToken = default);

    Task AddAsync(Guid sourceId, string messageId, DateTimeOffset handledOn, CancellationToken cancellationToken = default);

    Task ForgetSourceAsync(Guid sourceId, CancellationToken cancellationToken = default);
}

/// <summary>Ledger for tests and Memory storage. Cleared on restart.</summary>
public sealed class InMemoryEmailImportLedger : IEmailImportLedger
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<(Guid, string), DateTimeOffset> _items = new();

    public Task<bool> ContainsAsync(Guid sourceId, string messageId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_items.ContainsKey((sourceId, messageId)));

    public Task AddAsync(Guid sourceId, string messageId, DateTimeOffset handledOn, CancellationToken cancellationToken = default)
    {
        _items[(sourceId, messageId)] = handledOn;
        return Task.CompletedTask;
    }

    public Task ForgetSourceAsync(Guid sourceId, CancellationToken cancellationToken = default)
    {
        foreach (var key in _items.Keys.Where(k => k.Item1 == sourceId).ToArray())
        {
            _items.TryRemove(key, out _);
        }

        return Task.CompletedTask;
    }
}

/// <summary>One poll per source at a time (S-009C §4.2).</summary>
public interface IEmailSourceLock
{
    /// <summary>Returns a handle that releases the lock, or null when the source is already being polled.</summary>
    IDisposable? TryAcquire(Guid sourceId);
}

/// <summary>Phase 1 in-memory processing state: retry counts, imported attachments and skip markers (S-009C §4.13).</summary>
public interface IEmailIntakeState
{
    int RecordFailure(Guid sourceId, string messageId);

    bool IsAttachmentImported(Guid sourceId, string messageId, int attachmentIndex);

    void MarkAttachmentImported(Guid sourceId, string messageId, int attachmentIndex);

    /// <summary>True the first time a message is skipped, so the skip is logged once.</summary>
    bool TryMarkSkipped(Guid sourceId, string messageId);

    /// <summary>Drops everything kept for a message once it has left the watched folder.</summary>
    void Forget(Guid sourceId, string messageId);
}

/// <summary>Sends one attachment through the normal upload pipeline.</summary>
public interface IEmailDocumentIngestor
{
    Task<Guid> IngestAsync(EmailSource source, MailMessage message, MailAttachment attachment, CancellationToken cancellationToken = default);
}

public sealed class EmailSourceNotFoundException : Exception
{
    public EmailSourceNotFoundException(Guid id) : base($"Email source '{id}' was not found.") { }
}

/// <summary>Resolves the connector for a source type.</summary>
public sealed class MailboxConnectorResolver
{
    private readonly IReadOnlyDictionary<EmailSourceType, IMailboxConnector> _connectors;

    public MailboxConnectorResolver(IEnumerable<IMailboxConnector> connectors)
    {
        _connectors = connectors.GroupBy(c => c.Type).ToDictionary(g => g.Key, g => g.Last());
    }

    public IMailboxConnector Get(EmailSourceType type) =>
        _connectors.TryGetValue(type, out var connector) ? connector : throw new MailboxAccessException($"No connector is registered for {type}.");
}
~~~~

### 2. CREATE `src/BoldIdp.Application/EmailIntake/EmailSourceContracts.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **115 lines**.

~~~~csharp
using BoldIdp.Domain.EmailIntake;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Create/update body for an email source (S-009C §5). Enum values are sent as their names.</summary>
public sealed record EmailSourceRequest
{
    public string Name { get; init; } = string.Empty;

    public string Type { get; init; } = nameof(EmailSourceType.Microsoft365);

    /// <summary>Signed-in account. With the fake connector this is the account name; OAuth will replace it with an authorization code.</summary>
    public string Account { get; init; } = string.Empty;

    /// <summary>Live mode: the connection returned by the sign-in popup. The account is then taken from the connection.</summary>
    public Guid? ConnectionId { get; init; }

    public string? MailboxAddress { get; init; }

    public string Folder { get; init; } = "Inbox";

    public IReadOnlyList<string>? AllowedSenders { get; init; }

    public string? SubjectContains { get; init; }

    public bool OnlyUnread { get; init; } = true;

    public bool IgnoreInlineImages { get; init; } = true;

    public string? AfterImport { get; init; }

    public string? ImportedFolder { get; init; }

    public string? FailedFolder { get; init; }

    public int MaxRetries { get; init; } = 3;

    public int PollIntervalMinutes { get; init; } = 5;

    public bool Enabled { get; init; } = true;
}

public sealed record EmailSourceDto(
    Guid Id,
    string Name,
    string Type,
    string Account,
    string? MailboxAddress,
    string Folder,
    IReadOnlyList<string> AllowedSenders,
    string? SubjectContains,
    bool OnlyUnread,
    bool IgnoreInlineImages,
    string AfterImport,
    string? ImportedFolder,
    string FailedFolder,
    int MaxRetries,
    int PollIntervalMinutes,
    bool Enabled,
    string Status,
    string? ConnectionError,
    DateTimeOffset? LastCheckedOn,
    DateTimeOffset CreatedOn,
    DateTimeOffset UpdatedOn,
    Guid? ConnectionId)
{
    public static EmailSourceDto From(EmailSource s) => new(
        s.Id, s.Name, s.Type.ToString(), s.Account, s.MailboxAddress, s.Folder, s.AllowedSenders, s.SubjectContains, s.OnlyUnread,
        s.IgnoreInlineImages, s.AfterImport.ToString(), s.ImportedFolder, s.FailedFolder, s.MaxRetries, s.PollIntervalMinutes,
        s.Enabled, s.Status.ToString(), s.ConnectionError, s.LastCheckedOn, s.CreatedOn, s.UpdatedOn, s.ConnectionId);
}

/// <summary>Live mode sends <c>ConnectionId</c> from the sign-in popup; fake mode sends <c>Account</c>.</summary>
public sealed record ReconnectEmailSourceRequest(string? Account, Guid? ConnectionId);

/// <summary>Tells the client whether sign-in is real (Live) or simulated (Fake) and which providers are configured.</summary>
/// <summary><see cref="ReadOnlyProviders"/>: providers configured for read-only access (testing); their sources can only use "Leave in mailbox".</summary>
public sealed record EmailIntakeSettingsDto(string ConnectorMode, IReadOnlyDictionary<string, bool> Providers, IReadOnlyList<string>? ReadOnlyProviders = null);

public sealed record OAuthStartRequest(string ClientOrigin);

public sealed record EmailConnectionCheckDto(string Name, bool Passed, string? Detail);

public sealed record EmailConnectionTestResultDto(bool Succeeded, IReadOnlyList<EmailConnectionCheckDto> Checks, string Mode);

public sealed record EmailActivityDto(
    Guid Id,
    Guid SourceId,
    string SourceName,
    DateTimeOffset ReceivedOn,
    string From,
    string Subject,
    int AttachmentCount,
    string Result,
    string Detail,
    IReadOnlyList<Guid> DocumentIds,
    DateTimeOffset OccurredOn)
{
    public static EmailActivityDto Create(EmailActivity a) =>
        new(a.Id, a.SourceId, a.SourceName, a.ReceivedOn, a.From, a.Subject, a.AttachmentCount, a.Result.ToString(), a.Detail, a.DocumentIds, a.OccurredOn);
}

public sealed record EmailActivityPageDto(IReadOnlyList<EmailActivityDto> Items, int Page, int PageSize, int Total);

/// <summary>Development-only message pushed into the fake mailbox.</summary>
public sealed record SimulatedMessageRequest
{
    public string From { get; init; } = string.Empty;

    public string Subject { get; init; } = string.Empty;

    public IReadOnlyList<SimulatedAttachment> Attachments { get; init; } = Array.Empty<SimulatedAttachment>();
}

public sealed record SimulatedAttachment(string FileName, string ContentType, string ContentBase64, bool IsInline = false);
~~~~

### 3. CREATE `src/BoldIdp.Application/EmailIntake/EmailIntakeProcessor.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **403 lines**.

~~~~csharp
using BoldIdp.Domain.EmailIntake;
using Microsoft.Extensions.Logging;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Polls one email source and imports its attachments (S-009C §4).</summary>
public sealed class EmailIntakeProcessor
{
    private readonly IEmailSourceRepository _sources;
    private readonly IEmailActivityRepository _activity;
    private readonly IMailboxAccess _access;
    private readonly MailboxConnectorResolver _connectors;
    private readonly IEmailDocumentIngestor _ingestor;
    private readonly IEmailIntakeState _state;
    private readonly IEmailImportLedger _ledger;
    private readonly TimeProvider _clock;
    private readonly ILogger<EmailIntakeProcessor> _logger;

    public EmailIntakeProcessor(
        IEmailSourceRepository sources,
        IEmailActivityRepository activity,
        IMailboxAccess access,
        MailboxConnectorResolver connectors,
        IEmailDocumentIngestor ingestor,
        IEmailIntakeState state,
        TimeProvider clock,
        ILogger<EmailIntakeProcessor> logger,
        IEmailImportLedger? ledger = null)
    {
        _ledger = ledger ?? new InMemoryEmailImportLedger();
        _sources = sources;
        _activity = activity;
        _access = access;
        _connectors = connectors;
        _ingestor = ingestor;
        _state = state;
        _clock = clock;
        _logger = logger;
    }

    /// <summary>Runs one poll. Connection problems set NeedsAttention instead of throwing.</summary>
    public async Task RunAsync(EmailSource source, CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow();
        source.RecordCheck(now);
        try
        {
            var credential = await _access.GetCredentialAsync(source, cancellationToken);
            var connector = _connectors.Get(source.Type);
            var messages = await connector.GetMessagesAsync(credential, source.MailboxToOpen, source.Folder, source.OnlyUnread, cancellationToken);
            foreach (var message in messages.OrderBy(m => m.ReceivedOn))
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (source.OnlyUnread && message.IsRead)
                {
                    continue;
                }

                // Read-only mode cannot mark or move mail: older mail is left alone and each email is imported once.
                if (source.AfterImport == AfterImportAction.LeaveInMailbox
                    && (message.ReceivedOn < source.CreatedOn || await _ledger.ContainsAsync(source.Id, message.Id, cancellationToken)))
                {
                    continue;
                }

                await ProcessMessageAsync(source, connector, credential, message, cancellationToken);
            }
        }
        catch (MailboxAuthenticationException ex)
        {
            await FailConnectionAsync(source, ex.Message, cancellationToken);
            return;
        }
        catch (MailboxAccessException ex)
        {
            await FailConnectionAsync(source, ex.Message, cancellationToken);
            return;
        }
        catch (MailboxTransientException ex)
        {
            // Throttling or an outage: keep the source Active and try again at the next interval.
            _logger.LogWarning("Email source {SourceId}: mailbox temporarily unavailable ({Reason}); will retry.", source.Id, ex.Message);
        }

        await SaveCheckAsync(source, cancellationToken);
    }

    /// <summary>
    /// Saves the poll outcome onto the latest stored copy, so an edit, pause or sign-in made while the poll ran is not overwritten.
    /// A connection error is kept only when the sign-in did not change in the meantime.
    /// </summary>
    private async Task SaveCheckAsync(EmailSource polled, CancellationToken cancellationToken)
    {
        var latest = await _sources.GetAsync(polled.TenantId, polled.Id, cancellationToken);
        if (latest is null)
        {
            return; // deleted while polling
        }

        if (!ReferenceEquals(latest, polled))
        {
            latest.RecordCheck(polled.LastCheckedOn ?? _clock.GetUtcNow());
            if (polled.ConnectionError is not null && latest.ConnectionError is null && latest.ConnectionId == polled.ConnectionId && latest.Account == polled.Account)
            {
                latest.MarkNeedsAttention(polled.ConnectionError, _clock.GetUtcNow());
            }
        }

        await _sources.SaveAsync(latest, cancellationToken);
    }

    private async Task ProcessMessageAsync(EmailSource source, IMailboxConnector connector, MailboxCredential credential, MailMessage message, CancellationToken cancellationToken)
    {
        if (!EmailIntakeRules.SenderAllowed(message.From, source.AllowedSenders))
        {
            await SkipOnceAsync(source, message, "Sender is not on the allowed list.", cancellationToken);
            return;
        }

        if (!EmailIntakeRules.SubjectAllowed(message.Subject, source.SubjectContains))
        {
            await SkipOnceAsync(source, message, $"Subject does not contain \"{source.SubjectContains}\".", cancellationToken);
            return;
        }

        var importable = new List<(int Index, MailAttachment Attachment)>();
        var skippedNotes = new List<string>();
        for (var i = 0; i < message.Attachments.Count; i++)
        {
            var attachment = message.Attachments[i];
            var isImage = EmailIntakeRules.IsImage(attachment.FileName, attachment.ContentType);
            if (source.IgnoreInlineImages && isImage && (attachment.IsInline || attachment.Content.Length < EmailIntakeRules.SmallImageBytes))
            {
                skippedNotes.Add($"{attachment.FileName} skipped (inline or small image)");
            }
            else if (!EmailIntakeRules.IsSupportedAttachment(attachment.FileName, attachment.ContentType))
            {
                skippedNotes.Add($"{attachment.FileName} skipped (unsupported file type)");
            }
            else
            {
                importable.Add((i, attachment));
            }
        }

        if (importable.Count == 0)
        {
            var reason = message.Attachments.Count == 0 ? "No attachment." : "No PDF, JPG or PNG attachment. " + string.Join("; ", skippedNotes) + ".";
            await SkipOnceAsync(source, message, reason, cancellationToken);
            return;
        }

        var documentIds = new List<Guid>();
        string? failure = null;
        foreach (var (index, attachment) in importable)
        {
            if (_state.IsAttachmentImported(source.Id, message.Id, index))
            {
                continue;
            }

            try
            {
                documentIds.Add(await _ingestor.IngestAsync(source, message, attachment, cancellationToken));
                _state.MarkAttachmentImported(source.Id, message.Id, index);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failure = $"{attachment.FileName} could not be imported: {ex.Message}";
                _logger.LogWarning("Email source {SourceId}: attachment {Index} of message {MessageId} failed to import.", source.Id, index, message.Id);
                break;
            }
        }

        var leave = source.AfterImport == AfterImportAction.LeaveInMailbox;
        if (failure is null)
        {
            if (leave)
            {
                await _ledger.AddAsync(source.Id, message.Id, _clock.GetUtcNow(), cancellationToken);
            }
            else
            {
                await connector.ApplyAfterImportAsync(credential, source.MailboxToOpen, source.Folder, message.Id, source.AfterImport, source.ImportedFolder, cancellationToken);
            }

            _state.Forget(source.Id, message.Id);
            var detail = $"{importable.Count} file{(importable.Count == 1 ? string.Empty : "s")} imported. {DescribeAction(source)}."
                + (skippedNotes.Count > 0 ? " " + string.Join("; ", skippedNotes) + "." : string.Empty);
            await LogAsync(source, message, EmailActivityResult.Imported, detail, documentIds, cancellationToken);
            return;
        }

        var attempts = _state.RecordFailure(source.Id, message.Id);
        if (attempts >= source.MaxRetries && leave)
        {
            await _ledger.AddAsync(source.Id, message.Id, _clock.GetUtcNow(), cancellationToken);
            _state.Forget(source.Id, message.Id);
            await LogAsync(source, message, EmailActivityResult.Failed, $"{failure} Tried {attempts} time{(attempts == 1 ? string.Empty : "s")}, left in the mailbox.", documentIds, cancellationToken);
        }
        else if (attempts >= source.MaxRetries)
        {
            await connector.EnsureFolderAsync(credential, source.MailboxToOpen, source.FailedFolder, cancellationToken);
            await connector.MoveAsync(credential, source.MailboxToOpen, source.Folder, message.Id, source.FailedFolder, cancellationToken);
            _state.Forget(source.Id, message.Id);
            await LogAsync(source, message, EmailActivityResult.Failed, $"{failure} Tried {attempts} time{(attempts == 1 ? string.Empty : "s")}, moved to {source.FailedFolder}.", documentIds, cancellationToken);
        }
        else
        {
            await LogAsync(source, message, EmailActivityResult.Failed, $"{failure} Will retry ({attempts} of {source.MaxRetries}).", documentIds, cancellationToken);
        }
    }

    private async Task SkipOnceAsync(EmailSource source, MailMessage message, string reason, CancellationToken cancellationToken)
    {
        if (_state.TryMarkSkipped(source.Id, message.Id))
        {
            await LogAsync(source, message, EmailActivityResult.Skipped, reason, Array.Empty<Guid>(), cancellationToken);
        }
    }

    private async Task FailConnectionAsync(EmailSource source, string reason, CancellationToken cancellationToken)
    {
        source.MarkNeedsAttention(reason, _clock.GetUtcNow());
        await SaveCheckAsync(source, cancellationToken);
        await _activity.AddAsync(new EmailActivity(Guid.NewGuid(), source.TenantId, source.Id, source.Name, _clock.GetUtcNow(), "—", "—", 0, EmailActivityResult.Failed, reason, Array.Empty<Guid>(), _clock.GetUtcNow()), cancellationToken);
        _logger.LogWarning("Email source {SourceId} needs attention: connection failed.", source.Id);
    }

    private Task LogAsync(EmailSource source, MailMessage message, EmailActivityResult result, string detail, IReadOnlyList<Guid> documentIds, CancellationToken cancellationToken) =>
        _activity.AddAsync(new EmailActivity(Guid.NewGuid(), source.TenantId, source.Id, source.Name, message.ReceivedOn, message.From, message.Subject, message.Attachments.Count, result, detail, documentIds.ToArray(), _clock.GetUtcNow()), cancellationToken);

    private static string DescribeAction(EmailSource source) => source.AfterImport switch
    {
        AfterImportAction.MarkReadAndMove => $"Marked as read and moved to {source.ImportedFolder}",
        AfterImportAction.MarkRead => "Marked as read",
        AfterImportAction.Move => $"Moved to {source.ImportedFolder}",
        AfterImportAction.MoveToDeletedItems => "Moved to Deleted Items",
        AfterImportAction.MarkReadAndArchive => "Marked as read and archived",
        AfterImportAction.Archive => "Archived",
        AfterImportAction.MoveToTrash => "Moved to Trash",
        AfterImportAction.LeaveInMailbox => "Left in the mailbox",
        _ => source.AfterImport.ToString()
    };
}

public sealed class EmailIntakeOptions
{
    public const string SectionName = "EmailIntake";

    public bool Enabled { get; set; } = true;

    /// <summary>How often the scheduler looks for due sources.</summary>
    public int TickSeconds { get; set; } = 30;

    /// <summary>Enables POST /email-sources/{id}/simulated-messages. Development only, Fake mode only.</summary>
    public bool AllowSimulatedMail { get; set; }

    public const string FakeMode = "Fake";
    public const string LiveMode = "Live";

    /// <summary>"Fake" (simulated mailboxes, default) or "Live" (real Microsoft 365 and Gmail sign-in).</summary>
    public string ConnectorMode { get; set; } = FakeMode;

    public EmailIntakeStorageOptions Storage { get; set; } = new();

    public EmailIntakeOAuthOptions OAuth { get; set; } = new();

    public bool IsLive => string.Equals(ConnectorMode, LiveMode, StringComparison.OrdinalIgnoreCase);
}

public sealed class EmailIntakeStorageOptions
{
    /// <summary>"File" or "Memory". Empty means File in Live mode and Memory in Fake mode.</summary>
    public string? Mode { get; set; }

    /// <summary>Folder for sources, connections and the Data Protection key ring. Empty means %LOCALAPPDATA%/BoldIdp/email-intake.</summary>
    public string? Path { get; set; }
}

public sealed class EmailIntakeOAuthOptions
{
    /// <summary>Public base URL of this server, used for the redirect URI, e.g. https://localhost:56432.</summary>
    public string? RedirectBaseUrl { get; set; }

    public OAuthClientOptions Microsoft { get; set; } = new() { Tenant = "organizations" };

    public OAuthClientOptions Google { get; set; } = new();
}

/// <summary>Client id and secret come from user-secrets or the environment, never from appsettings in source control.</summary>
public sealed class OAuthClientOptions
{
    public string? ClientId { get; set; }

    public string? ClientSecret { get; set; }

    /// <summary>Microsoft only: "organizations" (work accounts), "common" or a tenant id.</summary>
    public string? Tenant { get; set; }

    /// <summary>
    /// Microsoft only, for testing where an organisation grants just Mail.Read: sign-in asks for read-only mail access,
    /// emails stay in the mailbox ("Leave in mailbox") and only the signed-in user's own mailbox can be watched.
    /// </summary>
    public bool ReadOnly { get; set; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret);
}

/// <summary>Finds due sources and polls each one once, one poll per source at a time (S-009C §4.1, §4.2).</summary>
public sealed class EmailIntakeScheduler
{
    /// <summary>Sign-ins started in the dialog but never saved to a source are removed after this long.</summary>
    public static readonly TimeSpan OrphanConnectionAge = TimeSpan.FromDays(1);

    private readonly IEmailSourceRepository _sources;
    private readonly IEmailSourceLock _lock;
    private readonly EmailIntakeProcessor _processor;
    private readonly IMailboxConnectionStore _connections;
    private readonly IMailboxAccess _access;
    private readonly TimeProvider _clock;
    private readonly ILogger<EmailIntakeScheduler> _logger;

    public EmailIntakeScheduler(IEmailSourceRepository sources, IEmailSourceLock sourceLock, EmailIntakeProcessor processor, IMailboxConnectionStore connections, IMailboxAccess access, TimeProvider clock, ILogger<EmailIntakeScheduler> logger)
    {
        _sources = sources;
        _lock = sourceLock;
        _processor = processor;
        _connections = connections;
        _access = access;
        _clock = clock;
        _logger = logger;
    }

    /// <summary>Revokes connections that no source uses and that are older than <see cref="OrphanConnectionAge"/>.</summary>
    public async Task<int> RemoveOrphanConnectionsAsync(CancellationToken cancellationToken = default)
    {
        var used = (await _sources.ListAllAsync(cancellationToken)).Where(s => s.ConnectionId is not null).Select(s => s.ConnectionId!.Value).ToHashSet();
        var cutoff = _clock.GetUtcNow() - OrphanConnectionAge;
        var removed = 0;
        foreach (var connection in await _connections.ListAllAsync(cancellationToken))
        {
            if (!used.Contains(connection.Id) && connection.CreatedOn < cutoff)
            {
                await _access.ReleaseAsync(connection.TenantId, connection.Id, cancellationToken);
                await _connections.DeleteAsync(connection.TenantId, connection.Id, cancellationToken);
                removed++;
            }
        }

        if (removed > 0)
        {
            _logger.LogInformation("Removed {Count} unused mailbox sign-in(s).", removed);
        }

        return removed;
    }

    /// <summary>Returns the number of sources polled.</summary>
    public async Task<int> RunOnceAsync(CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow();
        var polled = 0;
        try
        {
            await RemoveOrphanConnectionsAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Cleaning up unused mailbox sign-ins failed; polling continues.");
        }

        foreach (var source in await _sources.ListAllAsync(cancellationToken))
        {
            if (!source.IsDue(now))
            {
                continue;
            }

            using var handle = _lock.TryAcquire(source.Id);
            if (handle is null)
            {
                continue;
            }

            try
            {
                await _processor.RunAsync(source, cancellationToken);
                polled++;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Polling email source {SourceId} failed; it runs again at its next interval.", source.Id);
            }
        }

        return polled;
    }
}
~~~~

### 4. CREATE `src/BoldIdp.Application/EmailIntake/EmailIntakeRegistration.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **141 lines**.

~~~~csharp
using BoldIdp.Contracts.Documents;
using BoldIdp.Application.Documents;
using BoldIdp.Domain.EmailIntake;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Integrations permissions used by email sources (S-009C §5). Policy name equals the permission.</summary>
public static class EmailIntakePermissions
{
    public const string ClaimType = "integration_permission";

    public const string Read = "Integrations.Read";
    public const string Manage = "Integrations.Manage";

    public static IReadOnlyList<string> All { get; } = new[] { Read, Manage };

    public static AuthorizationOptions AddEmailIntakePolicies(this AuthorizationOptions options)
    {
        foreach (var permission in All)
        {
            options.AddPolicy(permission, policy => policy.RequireAuthenticatedUser().RequireClaim(ClaimType, permission));
        }

        return options;
    }
}

/// <summary>Sends one attachment through <see cref="UploadDocumentCommand"/> with SourceSystem "Email".</summary>
public sealed class MediatorEmailDocumentIngestor : IEmailDocumentIngestor
{
    public const string SourceSystem = "Email";

    private readonly IServiceScopeFactory _scopes;

    public MediatorEmailDocumentIngestor(IServiceScopeFactory scopes) => _scopes = scopes;

    public async Task<Guid> IngestAsync(EmailSource source, MailMessage message, MailAttachment attachment, CancellationToken cancellationToken = default)
    {
        using var scope = _scopes.CreateScope();
        var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();
        var response = await mediator.Send(new UploadDocumentCommand(new UploadDocumentRequest
        {
            TenantId = source.TenantId,
            FileName = NormalizeFileName(attachment.FileName, attachment.ContentType),
            ContentType = NormalizeContentType(attachment.FileName, attachment.ContentType),
            ContentBytes = attachment.Content,
            SourceSystem = SourceSystem
        }), cancellationToken);
        return response.DocumentId;
    }

    /// <summary>The upload validator needs an extension; attachments matched by content type alone get one.</summary>
    internal static string NormalizeFileName(string fileName, string? contentType)
    {
        var name = string.IsNullOrWhiteSpace(fileName) ? "attachment" : Path.GetFileName(fileName);
        if (!string.IsNullOrEmpty(Path.GetExtension(name)))
        {
            return name;
        }

        return (contentType ?? string.Empty).ToLowerInvariant() switch
        {
            "application/pdf" => name + ".pdf",
            "image/png" => name + ".png",
            "image/jpeg" or "image/jpg" => name + ".jpg",
            _ => name
        };
    }

    /// <summary>Mail clients send loose types (image/jpg, application/octet-stream); the upload validator expects canonical ones.</summary>
    internal static string NormalizeContentType(string fileName, string? contentType) => Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant() switch
    {
        ".pdf" => "application/pdf",
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        _ => string.Equals(contentType, "image/jpg", StringComparison.OrdinalIgnoreCase) ? "image/jpeg"
            : string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType
    };
}

/// <summary>Runs the email intake scheduler every <see cref="EmailIntakeOptions.TickSeconds"/>.</summary>
public sealed class EmailIntakeHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly EmailIntakeOptions _options;
    private readonly ILogger<EmailIntakeHostedService> _logger;

    public EmailIntakeHostedService(IServiceScopeFactory scopes, IOptions<EmailIntakeOptions> options, ILogger<EmailIntakeHostedService> logger)
    {
        _scopes = scopes;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.Enabled) return;
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(1, _options.TickSeconds)));
        do
        {
            try
            {
                using var scope = _scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<EmailIntakeScheduler>().RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Email intake pass failed; it will run again at the next interval.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

public static class EmailIntakeApplicationRegistration
{
    /// <summary>Application services for S-009C. Infrastructure supplies repositories, state, sign-in and connectors.</summary>
    public static IServiceCollection AddEmailIntakeApplication(this IServiceCollection services)
    {
        services.AddOptions<EmailIntakeOptions>().BindConfiguration(EmailIntakeOptions.SectionName);
        services.AddSingleton<MailboxConnectorResolver>();
        services.AddSingleton<IEmailDocumentIngestor, MediatorEmailDocumentIngestor>();
        services.AddScoped<EmailSourceService>();
        services.AddScoped<MailboxOAuthService>();
        services.AddScoped<EmailIntakeProcessor>();
        services.AddScoped<EmailIntakeScheduler>();
        services.AddHostedService<EmailIntakeHostedService>();
        global::BoldIdp.Application.FolderIntake.FolderIntakeApplicationRegistration.AddFolderIntakeApplication(services);
        return services;
    }
}
~~~~

---

When every file above is done, continue with Part 3.
