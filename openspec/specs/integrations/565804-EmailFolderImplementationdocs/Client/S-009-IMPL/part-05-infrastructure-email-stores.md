# Email and folder intake implementation guide, server (bold-idp-server) — Part 5 of 10: Email intake infrastructure (registration, stores, simulated mailboxes)

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Infrastructure registration (also registers watched-folder services), in-memory and encrypted file stores, and the Fake (simulated) mailbox connectors.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Infrastructure/EmailIntake/EmailIntakeInfrastructureRegistration.cs` | CREATE | 76 |
| 2 | `src/BoldIdp.Infrastructure/EmailIntake/InMemoryEmailIntakeStores.cs` | CREATE | 188 |
| 3 | `src/BoldIdp.Infrastructure/EmailIntake/FileEmailIntakeStores.cs` | CREATE | 220 |
| 4 | `src/BoldIdp.Infrastructure/EmailIntake/FakeMailboxConnector.cs` | CREATE | 265 |

---

### 1. CREATE `src/BoldIdp.Infrastructure/EmailIntake/EmailIntakeInfrastructureRegistration.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **76 lines**.

~~~~csharp
using BoldIdp.Application.EmailIntake;
using BoldIdp.Application.FolderIntake;
using BoldIdp.Infrastructure.FolderIntake;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace BoldIdp.Infrastructure.EmailIntake;

public static class EmailIntakeInfrastructureRegistration
{
    /// <summary>
    /// S-009C. ConnectorMode "Fake" (default): simulated mailboxes, nothing leaves the server.
    /// "Live": real Microsoft 365 / Gmail sign-in and mailbox access. Storage defaults to File in Live mode and Memory in Fake mode.
    /// </summary>
    public static IServiceCollection AddEmailIntakeInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var options = configuration.GetSection(EmailIntakeOptions.SectionName).Get<EmailIntakeOptions>() ?? new EmailIntakeOptions();
        var storage = string.IsNullOrWhiteSpace(options.Storage.Mode) ? (options.IsLive ? "File" : "Memory") : options.Storage.Mode;

        services.AddSingleton<IEmailActivityRepository, InMemoryEmailActivityRepository>();
        services.AddSingleton<IEmailSourceLock, InMemoryEmailSourceLock>();
        services.AddSingleton<IEmailIntakeState, InMemoryEmailIntakeState>();
        services.AddSingleton<IOAuthStateStore, InMemoryOAuthStateStore>();

        if (string.Equals(storage, "File", StringComparison.OrdinalIgnoreCase))
        {
            var paths = EmailIntakeStoragePaths.From(options);
            Directory.CreateDirectory(paths.Keys);
            services.AddSingleton(paths);

            // Without a persisted key ring, tokens saved before a restart (or on IIS without a user profile) could not be decrypted.
            var protection = services.AddDataProtection().SetApplicationName("BoldIdp.Server").PersistKeysToFileSystem(new DirectoryInfo(paths.Keys));
            if (OperatingSystem.IsWindows())
            {
                protection.ProtectKeysWithDpapi();
            }

            services.AddSingleton<IEmailSourceRepository, FileEmailSourceRepository>();
            services.AddSingleton<IMailboxConnectionStore, FileMailboxConnectionStore>();
            services.AddSingleton<IFolderSourceRepository, FileFolderSourceRepository>();
            services.AddSingleton<IEmailImportLedger, FileEmailImportLedger>();
        }
        else
        {
            services.AddSingleton<IEmailSourceRepository, InMemoryEmailSourceRepository>();
            services.AddSingleton<IMailboxConnectionStore, InMemoryMailboxConnectionStore>();
            services.AddSingleton<IFolderSourceRepository, InMemoryFolderSourceRepository>();
            services.AddSingleton<IEmailImportLedger, InMemoryEmailImportLedger>();
        }

        // S-009D watched folders share the activity log, state and lock registered above.
        services.AddSingleton<IFolderFileSystem, PhysicalFolderFileSystem>();

        services.AddHttpClient(OAuthProviderBase.HttpClientName, c => c.Timeout = TimeSpan.FromSeconds(30));
        services.AddHttpClient(LiveMailboxConnectorBase.HttpClientName, c => c.Timeout = TimeSpan.FromSeconds(100));
        services.AddSingleton<IMailboxOAuthProvider, MicrosoftOAuthProvider>();
        services.AddSingleton<IMailboxOAuthProvider, GoogleOAuthProvider>();

        if (options.IsLive)
        {
            services.AddSingleton<IMailboxAccess, LiveMailboxAccess>();
            services.AddSingleton<IMailboxConnector, GraphMailboxConnector>();
            services.AddSingleton<IMailboxConnector, GmailMailboxConnector>();
        }
        else
        {
            services.AddSingleton<FakeMailboxStore>();
            services.AddSingleton<IMailboxAccess, FakeMailboxAccess>();
            services.AddSingleton<IMailboxConnector, FakeMicrosoft365Connector>();
            services.AddSingleton<IMailboxConnector, FakeGmailConnector>();
        }

        return services;
    }
}
~~~~

### 2. CREATE `src/BoldIdp.Infrastructure/EmailIntake/InMemoryEmailIntakeStores.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **188 lines**.

~~~~csharp
using System.Collections.Concurrent;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;

namespace BoldIdp.Infrastructure.EmailIntake;

public sealed class InMemoryEmailSourceRepository : IEmailSourceRepository
{
    private readonly ConcurrentDictionary<Guid, EmailSource> _sources = new();

    public Task SaveAsync(EmailSource source, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(source);
        _sources[source.Id] = source;
        return Task.CompletedTask;
    }

    public Task<EmailSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_sources.TryGetValue(sourceId, out var s) && s.TenantId == tenantId ? s : null);

    public Task<IReadOnlyList<EmailSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<EmailSource>>(_sources.Values.Where(s => s.TenantId == tenantId).OrderBy(s => s.CreatedOn).ToArray());

    public Task<IReadOnlyList<EmailSource>> ListAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<EmailSource>>(_sources.Values.OrderBy(s => s.CreatedOn).ToArray());

    public Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default)
    {
        if (_sources.TryGetValue(sourceId, out var s) && s.TenantId == tenantId)
        {
            return Task.FromResult(_sources.TryRemove(sourceId, out _));
        }

        return Task.FromResult(false);
    }
}

public sealed class InMemoryEmailActivityRepository : IEmailActivityRepository
{
    private const int MaxEntries = 5000;
    private readonly ConcurrentQueue<(long Sequence, EmailActivity Activity)> _items = new();
    private long _sequence;

    public Task AddAsync(EmailActivity activity, CancellationToken cancellationToken = default)
    {
        _items.Enqueue((Interlocked.Increment(ref _sequence), activity));
        while (_items.Count > MaxEntries && _items.TryDequeue(out _))
        {
        }

        return Task.CompletedTask;
    }

    /// <summary>Newest first; entries with the same timestamp keep reverse insertion order.</summary>
    public Task<(IReadOnlyList<EmailActivity> Items, int Total)> ListAsync(Guid tenantId, Guid? sourceId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var matching = _items.Where(e => e.Activity.TenantId == tenantId && (sourceId is null || e.Activity.SourceId == sourceId))
            .OrderByDescending(e => e.Activity.OccurredOn)
            .ThenByDescending(e => e.Sequence)
            .Select(e => e.Activity)
            .ToArray();
        IReadOnlyList<EmailActivity> items = matching.Skip((page - 1) * pageSize).Take(pageSize).ToArray();
        return Task.FromResult((items, matching.Length));
    }
}

/// <summary>Connections kept in memory (Storage:Mode = Memory). A restart signs every source out.</summary>
public sealed class InMemoryMailboxConnectionStore : IMailboxConnectionStore
{
    private readonly ConcurrentDictionary<Guid, MailboxConnection> _connections = new();

    public Task SaveAsync(MailboxConnection connection, CancellationToken cancellationToken = default)
    {
        _connections[connection.Id] = connection;
        return Task.CompletedTask;
    }

    public Task<MailboxConnection?> GetAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_connections.TryGetValue(connectionId, out var c) && c.TenantId == tenantId ? c : null);

    public Task<IReadOnlyList<MailboxConnection>> ListAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<MailboxConnection>>(_connections.Values.ToArray());

    public Task DeleteAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default)
    {
        if (_connections.TryGetValue(connectionId, out var c) && c.TenantId == tenantId)
        {
            _connections.TryRemove(connectionId, out _);
        }

        return Task.CompletedTask;
    }
}

/// <summary>Pending popup sign-ins and their results, kept 10 minutes. Single server instance.</summary>
public sealed class InMemoryOAuthStateStore : IOAuthStateStore
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    private readonly ConcurrentDictionary<string, OAuthPendingSignIn> _pending = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, (Guid TenantId, OAuthSignInResult Result, DateTimeOffset At)> _results = new(StringComparer.Ordinal);
    private readonly TimeProvider _clock;

    public InMemoryOAuthStateStore(TimeProvider clock) => _clock = clock;

    public void Add(OAuthPendingSignIn pending)
    {
        Sweep();
        _pending[pending.State] = pending;
    }

    public OAuthPendingSignIn? Take(string state) =>
        _pending.TryRemove(state, out var pending) && pending.CreatedOn + Lifetime > _clock.GetUtcNow() ? pending : null;

    public void Complete(string state, Guid tenantId, OAuthSignInResult result) => _results[state] = (tenantId, result, _clock.GetUtcNow());

    public OAuthSignInResult? GetResult(Guid tenantId, string state)
    {
        if (_results.TryGetValue(state, out var done) && done.TenantId == tenantId)
        {
            return done.Result;
        }

        return _pending.TryGetValue(state, out var pending) && pending.TenantId == tenantId && pending.CreatedOn + Lifetime > _clock.GetUtcNow()
            ? OAuthSignInResult.Pending
            : null;
    }

    private void Sweep()
    {
        var cutoff = _clock.GetUtcNow() - Lifetime;
        foreach (var item in _pending.Where(p => p.Value.CreatedOn < cutoff).ToArray()) _pending.TryRemove(item.Key, out _);
        foreach (var item in _results.Where(r => r.Value.At < cutoff).ToArray()) _results.TryRemove(item.Key, out _);
    }
}

public sealed class InMemoryEmailSourceLock : IEmailSourceLock
{
    private readonly ConcurrentDictionary<Guid, byte> _held = new();

    public IDisposable? TryAcquire(Guid sourceId) => _held.TryAdd(sourceId, 0) ? new Release(_held, sourceId) : null;

    private sealed class Release : IDisposable
    {
        private readonly ConcurrentDictionary<Guid, byte> _held;
        private readonly Guid _id;
        private int _disposed;

        public Release(ConcurrentDictionary<Guid, byte> held, Guid id)
        {
            _held = held;
            _id = id;
        }

        public void Dispose()
        {
            if (Interlocked.Exchange(ref _disposed, 1) == 0)
            {
                _held.TryRemove(_id, out _);
            }
        }
    }
}

public sealed class InMemoryEmailIntakeState : IEmailIntakeState
{
    private readonly ConcurrentDictionary<(Guid, string), int> _failures = new();
    private readonly ConcurrentDictionary<(Guid, string, int), byte> _imported = new();
    private readonly ConcurrentDictionary<(Guid, string), byte> _skipped = new();

    public int RecordFailure(Guid sourceId, string messageId) => _failures.AddOrUpdate((sourceId, messageId), 1, (_, n) => n + 1);

    public bool IsAttachmentImported(Guid sourceId, string messageId, int attachmentIndex) => _imported.ContainsKey((sourceId, messageId, attachmentIndex));

    public void MarkAttachmentImported(Guid sourceId, string messageId, int attachmentIndex) => _imported[(sourceId, messageId, attachmentIndex)] = 0;

    public bool TryMarkSkipped(Guid sourceId, string messageId) => _skipped.TryAdd((sourceId, messageId), 0);

    public void Forget(Guid sourceId, string messageId)
    {
        _failures.TryRemove((sourceId, messageId), out _);
        _skipped.TryRemove((sourceId, messageId), out _);
        foreach (var key in _imported.Keys.Where(k => k.Item1 == sourceId && k.Item2 == messageId).ToArray())
        {
            _imported.TryRemove(key, out _);
        }
    }
}
~~~~

### 3. CREATE `src/BoldIdp.Infrastructure/EmailIntake/FileEmailIntakeStores.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **220 lines**.

~~~~csharp
using System.Text.Json;
using System.Text.Json.Serialization;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using Microsoft.AspNetCore.DataProtection;

namespace BoldIdp.Infrastructure.EmailIntake;

/// <summary>
/// A JSON file holding a list of records, loaded once and rewritten atomically (temp file + replace) on every change.
/// Phase 1 storage for email intake (S-009C v1.1 §4); replace with a database behind the same interfaces later.
/// </summary>
internal sealed class JsonFileList<T>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly string _path;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private List<T>? _items;

    public JsonFileList(string path) => _path = path;

    public async Task<IReadOnlyList<T>> ReadAsync(CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            return (await LoadAsync(cancellationToken)).ToArray();
        }
        finally
        {
            _gate.Release();
        }
    }

    /// <summary>Applies <paramref name="change"/> to the list and saves it. Returns what <paramref name="change"/> returns.</summary>
    public async Task<TResult> UpdateAsync<TResult>(Func<List<T>, TResult> change, CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            var items = await LoadAsync(cancellationToken);
            var result = change(items);
            Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
            var temp = _path + ".tmp";
            await using (var stream = File.Create(temp))
            {
                await JsonSerializer.SerializeAsync(stream, items, Json, cancellationToken);
            }

            File.Move(temp, _path, overwrite: true);
            return result;
        }
        finally
        {
            _gate.Release();
        }
    }

    private async Task<List<T>> LoadAsync(CancellationToken cancellationToken)
    {
        if (_items is not null)
        {
            return _items;
        }

        if (!File.Exists(_path))
        {
            return _items = new List<T>();
        }

        await using var stream = File.OpenRead(_path);
        _items = await JsonSerializer.DeserializeAsync<List<T>>(stream, Json, cancellationToken) ?? new List<T>();
        return _items;
    }
}

/// <summary>Email sources saved in <c>{storage}/sources.json</c>. Holds no secrets.</summary>
public sealed class FileEmailSourceRepository : IEmailSourceRepository
{
    private readonly JsonFileList<EmailSourceSnapshot> _file;

    public FileEmailSourceRepository(EmailIntakeStoragePaths paths) => _file = new JsonFileList<EmailSourceSnapshot>(Path.Combine(paths.Root, "sources.json"));

    public Task SaveAsync(EmailSource source, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items =>
        {
            items.RemoveAll(s => s.Id == source.Id);
            items.Add(source.ToSnapshot());
            return true;
        }, cancellationToken);

    public async Task<EmailSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default)
    {
        var snapshot = (await _file.ReadAsync(cancellationToken)).FirstOrDefault(s => s.Id == sourceId && s.TenantId == tenantId);
        return snapshot is null ? null : EmailSource.FromSnapshot(snapshot);
    }

    public async Task<IReadOnlyList<EmailSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).Where(s => s.TenantId == tenantId).OrderBy(s => s.CreatedOn).Select(EmailSource.FromSnapshot).ToArray();

    public async Task<IReadOnlyList<EmailSource>> ListAllAsync(CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).OrderBy(s => s.CreatedOn).Select(EmailSource.FromSnapshot).ToArray();

    public Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items => items.RemoveAll(s => s.Id == sourceId && s.TenantId == tenantId) > 0, cancellationToken);
}

/// <summary>Emails handled by "Leave in mailbox" sources, saved in <c>{storage}/imported-emails.json</c> so a restart never imports them again.</summary>
public sealed class FileEmailImportLedger : IEmailImportLedger
{
    private readonly JsonFileList<ImportedEmail> _file;

    public FileEmailImportLedger(EmailIntakeStoragePaths paths) => _file = new JsonFileList<ImportedEmail>(Path.Combine(paths.Root, "imported-emails.json"));

    public async Task<bool> ContainsAsync(Guid sourceId, string messageId, CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).Any(e => e.SourceId == sourceId && e.MessageId == messageId);

    public Task AddAsync(Guid sourceId, string messageId, DateTimeOffset handledOn, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items =>
        {
            if (!items.Any(e => e.SourceId == sourceId && e.MessageId == messageId))
            {
                items.Add(new ImportedEmail(sourceId, messageId, handledOn));
            }

            return true;
        }, cancellationToken);

    public Task ForgetSourceAsync(Guid sourceId, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items => items.RemoveAll(e => e.SourceId == sourceId), cancellationToken);

    public sealed record ImportedEmail(Guid SourceId, string MessageId, DateTimeOffset HandledOn);
}

/// <summary>
/// Mailbox connections saved in <c>{storage}/connections.json</c>. The refresh token is encrypted with ASP.NET Core Data Protection;
/// the plain token exists only in memory.
/// </summary>
public sealed class FileMailboxConnectionStore : IMailboxConnectionStore
{
    private const string Purpose = "BoldIdp.EmailIntake.RefreshTokens.v1";

    private readonly JsonFileList<StoredConnection> _file;
    private readonly IDataProtector _protector;

    public FileMailboxConnectionStore(EmailIntakeStoragePaths paths, IDataProtectionProvider protection)
    {
        _file = new JsonFileList<StoredConnection>(Path.Combine(paths.Root, "connections.json"));
        _protector = protection.CreateProtector(Purpose);
    }

    /// <summary>On-disk shape. <see cref="ProtectedRefreshToken"/> is the encrypted token.</summary>
    public sealed record StoredConnection(Guid Id, Guid TenantId, EmailSourceType Type, string Account, string ProtectedRefreshToken, string Scopes, DateTimeOffset CreatedOn, DateTimeOffset? LastRefreshedOn);

    public Task SaveAsync(MailboxConnection connection, CancellationToken cancellationToken = default)
    {
        var stored = new StoredConnection(connection.Id, connection.TenantId, connection.Type, connection.Account, _protector.Protect(connection.RefreshToken), connection.Scopes, connection.CreatedOn, connection.LastRefreshedOn);
        return _file.UpdateAsync(items =>
        {
            items.RemoveAll(c => c.Id == connection.Id);
            items.Add(stored);
            return true;
        }, cancellationToken);
    }

    public async Task<MailboxConnection?> GetAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default)
    {
        var stored = (await _file.ReadAsync(cancellationToken)).FirstOrDefault(c => c.Id == connectionId && c.TenantId == tenantId);
        return stored is null ? null : Unprotect(stored);
    }

    public async Task<IReadOnlyList<MailboxConnection>> ListAllAsync(CancellationToken cancellationToken = default) =>
        (await _file.ReadAsync(cancellationToken)).Select(Unprotect).OfType<MailboxConnection>().ToArray();

    public Task DeleteAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default) =>
        _file.UpdateAsync(items => items.RemoveAll(c => c.Id == connectionId && c.TenantId == tenantId), cancellationToken);

    /// <summary>A token that can no longer be decrypted (lost key ring) yields an empty token, which fails refresh and asks the user to sign in again.</summary>
    private MailboxConnection Unprotect(StoredConnection c)
    {
        string token;
        try
        {
            token = _protector.Unprotect(c.ProtectedRefreshToken);
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            token = string.Empty;
        }

        return new MailboxConnection(c.Id, c.TenantId, c.Type, c.Account, token, c.Scopes, c.CreatedOn, c.LastRefreshedOn);
    }
}

/// <summary>Resolved storage folder for email intake files and the Data Protection key ring.</summary>
public sealed class EmailIntakeStoragePaths
{
    public EmailIntakeStoragePaths(string root)
    {
        Root = root;
        Keys = Path.Combine(root, "keys");
    }

    public string Root { get; }

    public string Keys { get; }

    public static EmailIntakeStoragePaths From(EmailIntakeOptions options)
    {
        var root = string.IsNullOrWhiteSpace(options.Storage.Path)
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.Create), "BoldIdp", "email-intake")
            : Environment.ExpandEnvironmentVariables(options.Storage.Path);
        return new EmailIntakeStoragePaths(Path.GetFullPath(root));
    }
}
~~~~

### 4. CREATE `src/BoldIdp.Infrastructure/EmailIntake/FakeMailboxConnector.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **265 lines**.

~~~~csharp
using System.Collections.Concurrent;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;

namespace BoldIdp.Infrastructure.EmailIntake;

/// <summary>
/// In-memory mailboxes behind the fake connectors (S-009C §1). Lets development and tests run the whole intake flow
/// without Microsoft Graph or the Gmail API. Replace with real connectors once OAuth and a secrets store exist.
/// </summary>
public sealed class FakeMailboxStore
{
    private static readonly string[] Microsoft365Folders = { "Inbox", "Inbox/Invoices", "Inbox/Purchase Orders", "Processed", "Failed", "Deleted Items" };
    private static readonly string[] GmailLabels = { "Inbox", "Invoices", "Purchase Orders", "Archive", "Trash" };

    private readonly ConcurrentDictionary<(EmailSourceType, string), Mailbox> _mailboxes = new();
    private readonly ConcurrentDictionary<string, byte> _revoked = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Folder or label name to messages. Locked per mailbox.</summary>
    public sealed class Mailbox
    {
        public object Gate { get; } = new();

        public Dictionary<string, List<FakeMessage>> Folders { get; } = new(StringComparer.OrdinalIgnoreCase);
    }

    public sealed class FakeMessage
    {
        public required string Id { get; init; }

        public required string From { get; init; }

        public required string Subject { get; init; }

        public required DateTimeOffset ReceivedOn { get; init; }

        public bool IsRead { get; set; }

        public required IReadOnlyList<MailAttachment> Attachments { get; init; }

        public MailMessage ToMessage() => new(Id, From, Subject, ReceivedOn, IsRead, Attachments);
    }

    public Mailbox Get(EmailSourceType type, string mailbox) => _mailboxes.GetOrAdd((type, mailbox.Trim().ToLowerInvariant()), _ =>
    {
        var box = new Mailbox();
        foreach (var name in type == EmailSourceType.Gmail ? GmailLabels : Microsoft365Folders)
        {
            box.Folders[name] = new List<FakeMessage>();
        }

        return box;
    });

    /// <summary>Puts a message in a folder and returns its id.</summary>
    public string Deliver(EmailSourceType type, string mailbox, string folder, string from, string subject, IReadOnlyList<MailAttachment> attachments, DateTimeOffset receivedOn, bool isRead = false)
    {
        var box = Get(type, mailbox);
        var message = new FakeMessage { Id = Guid.NewGuid().ToString("N"), From = from, Subject = subject, ReceivedOn = receivedOn, IsRead = isRead, Attachments = attachments };
        lock (box.Gate)
        {
            if (!box.Folders.TryGetValue(folder, out var list))
            {
                list = new List<FakeMessage>();
                box.Folders[folder] = list;
            }

            list.Add(message);
        }

        return message.Id;
    }

    /// <summary>Simulates revoked consent or a changed password for an account.</summary>
    public void Revoke(string account) => _revoked[account.Trim()] = 0;

    public void Restore(string account) => _revoked.TryRemove(account.Trim(), out _);

    public bool IsRevoked(string account) => _revoked.ContainsKey(account.Trim());

    public IReadOnlyList<FakeMessage> Messages(EmailSourceType type, string mailbox, string folder)
    {
        var box = Get(type, mailbox);
        lock (box.Gate)
        {
            return box.Folders.TryGetValue(folder, out var list) ? list.ToArray() : Array.Empty<FakeMessage>();
        }
    }
}

/// <summary>Fake access: accepts any email-shaped account that is not revoked and issues an opaque token. No real mailbox is contacted.</summary>
public sealed class FakeMailboxAccess : IMailboxAccess
{
    private readonly FakeMailboxStore _store;

    public FakeMailboxAccess(FakeMailboxStore store) => _store = store;

    public string Mode => EmailIntakeOptions.FakeMode;

    public Task<MailboxCredential> ResolveAsync(Guid tenantId, EmailSourceType type, string? account, Guid? connectionId, CancellationToken cancellationToken = default)
    {
        var trimmed = (account ?? string.Empty).Trim();
        if (trimmed.Length == 0 || !trimmed.Contains('@'))
        {
            throw new MailboxAuthenticationException("Sign in with a valid account.");
        }

        if (_store.IsRevoked(trimmed))
        {
            throw new MailboxAuthenticationException("Sign-in failed. The account's password changed or consent was revoked.");
        }

        return Task.FromResult(new MailboxCredential(trimmed, "fake-" + Guid.NewGuid().ToString("N")));
    }

    public Task<MailboxCredential> GetCredentialAsync(EmailSource source, CancellationToken cancellationToken = default) =>
        ResolveAsync(source.TenantId, source.Type, source.Account, source.ConnectionId, cancellationToken);

    public Task ReleaseAsync(Guid tenantId, Guid? connectionId, CancellationToken cancellationToken = default) => Task.CompletedTask;
}

/// <summary>Fake connector shared by both types; <see cref="Type"/> selects the folder set and the action semantics.</summary>
public class FakeMailboxConnector : IMailboxConnector
{
    private readonly FakeMailboxStore _store;

    public FakeMailboxConnector(EmailSourceType type, FakeMailboxStore store)
    {
        Type = type;
        _store = store;
    }

    public EmailSourceType Type { get; }

    public Task<IReadOnlyList<string>> ListFoldersAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken = default)
    {
        Authorize(credential);
        var box = _store.Get(Type, mailbox);
        lock (box.Gate)
        {
            return Task.FromResult<IReadOnlyList<string>>(box.Folders.Keys.OrderBy(k => k.Equals("Inbox", StringComparison.OrdinalIgnoreCase) ? 0 : 1).ThenBy(k => k, StringComparer.OrdinalIgnoreCase).ToArray());
        }
    }

    public virtual Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default)
    {
        Authorize(credential);
        var box = _store.Get(Type, mailbox);
        lock (box.Gate)
        {
            if (!box.Folders.TryGetValue(folder, out var list))
            {
                throw new MailboxAccessException($"The {(Type == EmailSourceType.Gmail ? "label" : "folder")} '{folder}' was not found.");
            }

            return Task.FromResult<IReadOnlyList<MailMessage>>(list.Where(m => !onlyUnread || !m.IsRead).Select(m => m.ToMessage()).ToArray());
        }
    }

    public Task ApplyAfterImportAsync(MailboxCredential credential, string mailbox, string folder, string messageId, AfterImportAction action, string? importedFolder, CancellationToken cancellationToken = default)
    {
        Authorize(credential);
        var box = _store.Get(Type, mailbox);
        lock (box.Gate)
        {
            var message = Find(box, folder, messageId);
            switch (action)
            {
                case AfterImportAction.MarkRead:
                    message.IsRead = true;
                    break;
                case AfterImportAction.MarkReadAndMove:
                    message.IsRead = true;
                    MoveLocked(box, folder, message, importedFolder ?? throw new MailboxAccessException("No folder for imported emails."));
                    break;
                case AfterImportAction.Move:
                    MoveLocked(box, folder, message, importedFolder ?? throw new MailboxAccessException("No folder for imported emails."));
                    break;
                case AfterImportAction.MoveToDeletedItems:
                    MoveLocked(box, folder, message, "Deleted Items");
                    break;
                case AfterImportAction.MarkReadAndArchive:
                    message.IsRead = true;
                    MoveLocked(box, folder, message, "Archive");
                    break;
                case AfterImportAction.Archive:
                    MoveLocked(box, folder, message, "Archive");
                    break;
                case AfterImportAction.MoveToTrash:
                    MoveLocked(box, folder, message, "Trash");
                    break;
                default:
                    throw new MailboxAccessException($"Unsupported action {action}.");
            }
        }

        return Task.CompletedTask;
    }

    public Task MoveAsync(MailboxCredential credential, string mailbox, string fromFolder, string messageId, string toFolder, CancellationToken cancellationToken = default)
    {
        Authorize(credential);
        var box = _store.Get(Type, mailbox);
        lock (box.Gate)
        {
            MoveLocked(box, fromFolder, Find(box, fromFolder, messageId), toFolder);
        }

        return Task.CompletedTask;
    }

    public Task EnsureFolderAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken = default)
    {
        Authorize(credential);
        var box = _store.Get(Type, mailbox);
        lock (box.Gate)
        {
            if (!box.Folders.ContainsKey(folder))
            {
                box.Folders[folder] = new List<FakeMailboxStore.FakeMessage>();
            }
        }

        return Task.CompletedTask;
    }

    private void Authorize(MailboxCredential credential)
    {
        if (credential is null || string.IsNullOrWhiteSpace(credential.AccessToken) || _store.IsRevoked(credential.Account))
        {
            throw new MailboxAuthenticationException("Sign-in expired. The account's password changed or consent was revoked.");
        }
    }

    private static FakeMailboxStore.FakeMessage Find(FakeMailboxStore.Mailbox box, string folder, string messageId) =>
        (box.Folders.TryGetValue(folder, out var list) ? list.FirstOrDefault(m => m.Id == messageId) : null)
        ?? throw new MailboxAccessException($"Message '{messageId}' is no longer in '{folder}'.");

    private static void MoveLocked(FakeMailboxStore.Mailbox box, string fromFolder, FakeMailboxStore.FakeMessage message, string toFolder)
    {
        if (string.Equals(fromFolder, toFolder, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        if (!box.Folders.TryGetValue(toFolder, out var target))
        {
            target = new List<FakeMailboxStore.FakeMessage>();
            box.Folders[toFolder] = target;
        }

        box.Folders[fromFolder].Remove(message);
        target.Add(message);
    }
}

public sealed class FakeMicrosoft365Connector : FakeMailboxConnector
{
    public FakeMicrosoft365Connector(FakeMailboxStore store) : base(EmailSourceType.Microsoft365, store) { }
}

public sealed class FakeGmailConnector : FakeMailboxConnector
{
    public FakeGmailConnector(FakeMailboxStore store) : base(EmailSourceType.Gmail, store) { }
}
~~~~

---

When every file above is done, continue with Part 6.
