# Email and folder intake implementation guide, server (bold-idp-server) — Part 3 of 10: Email intake application layer (sign-in and source service)

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

The popup OAuth sign-in service and the email source command/query service.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Application/EmailIntake/EmailIntakeOAuth.cs` | CREATE | 326 |
| 2 | `src/BoldIdp.Application/EmailIntake/EmailSourceService.cs` | CREATE | 341 |

---

### 1. CREATE `src/BoldIdp.Application/EmailIntake/EmailIntakeOAuth.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **326 lines**.

~~~~csharp
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using BoldIdp.Domain.EmailIntake;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Token endpoint answer. <see cref="RefreshToken"/> is null when the provider keeps the old one.</summary>
public sealed record OAuthTokenResult(string AccessToken, int ExpiresInSeconds, string? RefreshToken, string Scopes)
{
    public override string ToString() => $"OAuthTokenResult(expires in {ExpiresInSeconds}s)";
}

/// <summary>Microsoft identity platform or Google OAuth 2.0 (authorization code flow with PKCE, S-009C v1.1 §3).</summary>
public interface IMailboxOAuthProvider
{
    EmailSourceType Type { get; }

    /// <summary>Route segment: "microsoft" or "google".</summary>
    string RouteName { get; }

    bool IsConfigured { get; }

    string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri);

    Task<OAuthTokenResult> ExchangeCodeAsync(string code, string codeVerifier, string redirectUri, CancellationToken cancellationToken = default);

    /// <summary>Throws <see cref="MailboxAuthenticationException"/> when the refresh token is rejected, <see cref="MailboxTransientException"/> on outages.</summary>
    Task<OAuthTokenResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default);

    /// <summary>The signed-in email address.</summary>
    Task<string> GetAccountAsync(string accessToken, CancellationToken cancellationToken = default);

    /// <summary>Best effort; failures are ignored by the caller.</summary>
    Task RevokeAsync(string refreshToken, CancellationToken cancellationToken = default);
}

public sealed record OAuthPendingSignIn(string State, Guid TenantId, EmailSourceType Type, string CodeVerifier, string ClientOrigin, DateTimeOffset CreatedOn);

/// <summary>Status is Pending, Completed or Failed.</summary>
public sealed record OAuthSignInResult(string Status, Guid? ConnectionId, string? Account, string? Error)
{
    public static readonly OAuthSignInResult Pending = new("Pending", null, null, null);

    public static OAuthSignInResult Failed(string error) => new("Failed", null, null, error);
}

public sealed record OAuthStartResult(string AuthorizationUrl, string State);

/// <summary>Short-lived sign-in state (10 minutes, single use). One server instance; a shared store is needed for several.</summary>
public interface IOAuthStateStore
{
    void Add(OAuthPendingSignIn pending);

    /// <summary>Removes and returns the pending sign-in, or null when unknown or expired.</summary>
    OAuthPendingSignIn? Take(string state);

    void Complete(string state, Guid tenantId, OAuthSignInResult result);

    /// <summary>Pending while the user is still in the popup; null when the state is unknown, expired or of another tenant.</summary>
    OAuthSignInResult? GetResult(Guid tenantId, string state);
}

public sealed class OAuthSignInException : Exception
{
    public OAuthSignInException(string message) : base(message) { }
}

/// <summary>Popup sign-in: start, provider callback and result polling (S-009C v1.1 §3).</summary>
public sealed class MailboxOAuthService
{
    public const string CallbackPathTemplate = "/api/v1/email-sources/oauth/{0}/callback";

    private readonly IReadOnlyList<IMailboxOAuthProvider> _providers;
    private readonly IOAuthStateStore _states;
    private readonly IMailboxConnectionStore _connections;
    private readonly ITenantProvider _tenant;
    private readonly TimeProvider _clock;
    private readonly EmailIntakeOptions _options;
    private readonly ILogger<MailboxOAuthService> _logger;

    public MailboxOAuthService(
        IEnumerable<IMailboxOAuthProvider> providers,
        IOAuthStateStore states,
        IMailboxConnectionStore connections,
        ITenantProvider tenant,
        TimeProvider clock,
        IOptions<EmailIntakeOptions> options,
        ILogger<MailboxOAuthService> logger)
    {
        _providers = providers.ToArray();
        _states = states;
        _connections = connections;
        _tenant = tenant;
        _clock = clock;
        _options = options.Value;
        _logger = logger;
    }

    public bool IsLive => string.Equals(_options.ConnectorMode, EmailIntakeOptions.LiveMode, StringComparison.OrdinalIgnoreCase);

    /// <summary>Providers set to read-only access (EmailIntake:OAuth:Microsoft:ReadOnly).</summary>
    public IReadOnlyList<string> ReadOnlyProviders() =>
        _options.OAuth.Microsoft.ReadOnly ? new[] { EmailSourceType.Microsoft365.ToString() } : Array.Empty<string>();

    /// <summary>Which providers can sign in (configured client id and secret).</summary>
    public IReadOnlyDictionary<string, bool> ProviderStatus() =>
        Enum.GetValues<EmailSourceType>().ToDictionary(t => t.ToString(), t => IsLive && _providers.Any(p => p.Type == t && p.IsConfigured));

    public OAuthStartResult Start(string providerRoute, string clientOrigin, IReadOnlyCollection<string> allowedOrigins)
    {
        if (!IsLive)
        {
            throw new OAuthSignInException("Real sign-in is off. Set EmailIntake:ConnectorMode to Live.");
        }

        var provider = Find(providerRoute);
        if (!provider.IsConfigured)
        {
            throw new OAuthSignInException($"{provider.Type} sign-in is not configured. Add the client id and secret (see docs/integrations/email-sign-in-setup.md).");
        }

        var origin = (clientOrigin ?? string.Empty).Trim().TrimEnd('/');
        if (!allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase))
        {
            throw new OAuthSignInException("This client origin is not allowed. Add it to Cors:AllowedOrigins.");
        }

        var state = RandomToken();
        var verifier = RandomToken();
        _states.Add(new OAuthPendingSignIn(state, _tenant.GetTenantId(), provider.Type, verifier, origin, _clock.GetUtcNow()));
        return new OAuthStartResult(provider.BuildAuthorizationUrl(state, CodeChallenge(verifier), RedirectUri(provider.RouteName)), state);
    }

    /// <summary>Handles the provider redirect. Returns the result and the client origin to notify (null when the state is unknown).</summary>
    public async Task<(OAuthSignInResult Result, string? ClientOrigin)> HandleCallbackAsync(string providerRoute, string? code, string? state, string? error, string? errorDescription, CancellationToken cancellationToken = default)
    {
        var pending = string.IsNullOrWhiteSpace(state) ? null : _states.Take(state);
        if (pending is null)
        {
            return (OAuthSignInResult.Failed("The sign-in expired or was already used. Close this window and try again."), null);
        }

        // Keep reporting "Pending" while the provider exchange runs (the pending entry was just taken), so polling clients keep waiting.
        _states.Complete(pending.State, pending.TenantId, OAuthSignInResult.Pending);
        var result = OAuthSignInResult.Failed("Sign-in could not be completed on the server. Check the server log.");

        // The provider exchange must not stop when the popup closes, so the request's cancellation token is not used.
        cancellationToken = CancellationToken.None;
        try
        {
            var provider = Find(providerRoute);
            if (provider.Type != pending.Type)
            {
                result = OAuthSignInResult.Failed("The sign-in provider does not match.");
            }
            else if (!string.IsNullOrWhiteSpace(error))
            {
                result = OAuthSignInResult.Failed(error == "access_denied" ? "Access was not granted." : $"Sign-in failed: {errorDescription ?? error}");
            }
            else if (string.IsNullOrWhiteSpace(code))
            {
                result = OAuthSignInResult.Failed("Sign-in did not return a code.");
            }
            else
            {
                var tokens = await provider.ExchangeCodeAsync(code, pending.CodeVerifier, RedirectUri(provider.RouteName), cancellationToken);
                if (string.IsNullOrWhiteSpace(tokens.RefreshToken))
                {
                    result = OAuthSignInResult.Failed("The provider did not grant offline access, so background checks would stop. Remove the app's access in your account settings and sign in again.");
                }
                else
                {
                    var account = await provider.GetAccountAsync(tokens.AccessToken, cancellationToken);
                    var connection = new MailboxConnection(Guid.NewGuid(), pending.TenantId, pending.Type, account, tokens.RefreshToken, tokens.Scopes, _clock.GetUtcNow(), _clock.GetUtcNow());
                    await _connections.SaveAsync(connection, cancellationToken);
                    _logger.LogInformation("Mailbox connection {ConnectionId} ({Type}) signed in.", connection.Id, connection.Type);
                    result = new OAuthSignInResult("Completed", connection.Id, account, null);
                }
            }
        }
        catch (Exception ex) when (ex is MailboxAuthenticationException or MailboxTransientException or MailboxAccessException or OAuthSignInException or HttpRequestException)
        {
            _logger.LogWarning("Mailbox sign-in for {Type} failed: {Reason}", pending.Type, ex.GetType().Name);
            result = OAuthSignInResult.Failed(ex.Message);
        }
        catch (OperationCanceledException ex)
        {
            // HttpClient timeouts surface as TaskCanceledException: usually the server cannot reach Google/Microsoft (proxy or firewall).
            _logger.LogError(ex, "Mailbox sign-in for {Type} timed out talking to the provider.", pending.Type);
            result = OAuthSignInResult.Failed("The server could not reach the sign-in service in time. Check that the server can open https://oauth2.googleapis.com and https://login.microsoftonline.com (proxy or firewall).");
        }
        catch (Exception ex)
        {
            // Anything unexpected (storage, encryption, timeouts) must still produce a result, or the client only sees "expired".
            _logger.LogError(ex, "Mailbox sign-in for {Type} failed unexpectedly.", pending.Type);
            result = OAuthSignInResult.Failed($"Sign-in could not be completed on the server ({ex.GetType().Name}: {ex.Message}).");
        }

        _states.Complete(pending.State, pending.TenantId, result);
        return (result, pending.ClientOrigin);
    }

    public OAuthSignInResult? GetResult(string state) => _states.GetResult(_tenant.GetTenantId(), state);

    public string RedirectUri(string route) =>
        (_options.OAuth.RedirectBaseUrl ?? string.Empty).TrimEnd('/') + string.Format(System.Globalization.CultureInfo.InvariantCulture, CallbackPathTemplate, route);

    private IMailboxOAuthProvider Find(string route) =>
        _providers.FirstOrDefault(p => string.Equals(p.RouteName, route, StringComparison.OrdinalIgnoreCase))
        ?? throw new OAuthSignInException($"Unknown sign-in provider '{route}'.");

    private static string RandomToken() => Base64Url(RandomNumberGenerator.GetBytes(32));

    public static string CodeChallenge(string verifier) => Base64Url(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));

    public static string Base64Url(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

/// <summary>Live access: loads the signed-in connection and keeps a short-lived access token per connection in memory.</summary>
public sealed class LiveMailboxAccess : IMailboxAccess
{
    private static readonly TimeSpan Skew = TimeSpan.FromMinutes(2);

    private readonly IMailboxConnectionStore _connections;
    private readonly IReadOnlyList<IMailboxOAuthProvider> _providers;
    private readonly TimeProvider _clock;
    private readonly ILogger<LiveMailboxAccess> _logger;
    private readonly ConcurrentDictionary<Guid, (string Token, DateTimeOffset Expires)> _tokens = new();
    private readonly ConcurrentDictionary<Guid, SemaphoreSlim> _refreshLocks = new();

    public LiveMailboxAccess(IMailboxConnectionStore connections, IEnumerable<IMailboxOAuthProvider> providers, TimeProvider clock, ILogger<LiveMailboxAccess> logger)
    {
        _connections = connections;
        _providers = providers.ToArray();
        _clock = clock;
        _logger = logger;
    }

    public string Mode => EmailIntakeOptions.LiveMode;

    public async Task<MailboxCredential> ResolveAsync(Guid tenantId, EmailSourceType type, string? account, Guid? connectionId, CancellationToken cancellationToken = default)
    {
        if (connectionId is null)
        {
            throw new MailboxAuthenticationException("Sign in first.");
        }

        var connection = await _connections.GetAsync(tenantId, connectionId.Value, cancellationToken)
            ?? throw new MailboxAuthenticationException("The sign-in was not found. Sign in again.");
        if (connection.Type != type)
        {
            throw new MailboxAuthenticationException("The signed-in account belongs to another mailbox type.");
        }

        return await TokenAsync(connection, cancellationToken);
    }

    public Task<MailboxCredential> GetCredentialAsync(EmailSource source, CancellationToken cancellationToken = default) =>
        ResolveAsync(source.TenantId, source.Type, source.Account, source.ConnectionId, cancellationToken);

    public async Task ReleaseAsync(Guid tenantId, Guid? connectionId, CancellationToken cancellationToken = default)
    {
        if (connectionId is null)
        {
            return;
        }

        var connection = await _connections.GetAsync(tenantId, connectionId.Value, cancellationToken);
        _tokens.TryRemove(connectionId.Value, out _);
        if (connection is null)
        {
            return;
        }

        await _connections.DeleteAsync(tenantId, connection.Id, cancellationToken);
        try
        {
            await Provider(connection.Type).RevokeAsync(connection.RefreshToken, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning("Revoking mailbox connection {ConnectionId} failed; it was removed locally.", connection.Id);
        }
    }

    private async Task<MailboxCredential> TokenAsync(MailboxConnection connection, CancellationToken cancellationToken)
    {
        var now = _clock.GetUtcNow();
        if (_tokens.TryGetValue(connection.Id, out var cached) && cached.Expires - Skew > now)
        {
            return new MailboxCredential(connection.Account, cached.Token);
        }

        var gate = _refreshLocks.GetOrAdd(connection.Id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            if (_tokens.TryGetValue(connection.Id, out cached) && cached.Expires - Skew > _clock.GetUtcNow())
            {
                return new MailboxCredential(connection.Account, cached.Token);
            }

            var refreshed = await Provider(connection.Type).RefreshAsync(connection.RefreshToken, cancellationToken);
            _tokens[connection.Id] = (refreshed.AccessToken, _clock.GetUtcNow().AddSeconds(Math.Max(60, refreshed.ExpiresInSeconds)));

            // Microsoft rotates refresh tokens; keep the newest so the connection never ages out while it is used.
            var rotated = !string.IsNullOrWhiteSpace(refreshed.RefreshToken) && refreshed.RefreshToken != connection.RefreshToken;
            await _connections.SaveAsync(connection with
            {
                RefreshToken = rotated ? refreshed.RefreshToken! : connection.RefreshToken,
                LastRefreshedOn = _clock.GetUtcNow()
            }, cancellationToken);
            return new MailboxCredential(connection.Account, refreshed.AccessToken);
        }
        finally
        {
            gate.Release();
        }
    }

    private IMailboxOAuthProvider Provider(EmailSourceType type) =>
        _providers.FirstOrDefault(p => p.Type == type) ?? throw new MailboxAuthenticationException($"{type} sign-in is not configured.");
}
~~~~

### 2. CREATE `src/BoldIdp.Application/EmailIntake/EmailSourceService.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **341 lines**.

~~~~csharp
using BoldIdp.Domain.EmailIntake;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BoldIdp.Application.EmailIntake;

/// <summary>Commands and queries for email sources (S-009C §5). Tenant comes from <see cref="ITenantProvider"/> (ST-001).</summary>
public sealed class EmailSourceService
{
    private const int MaxActivityPageSize = 100;

    private readonly IEmailSourceRepository _sources;
    private readonly IEmailActivityRepository _activity;
    private readonly IMailboxAccess _access;
    private readonly MailboxConnectorResolver _connectors;
    private readonly ITenantProvider _tenant;
    private readonly TimeProvider _clock;
    private readonly ILogger<EmailSourceService> _logger;
    private readonly IEmailImportLedger _ledger;
    private readonly bool _microsoftReadOnly;

    public EmailSourceService(
        IEmailSourceRepository sources,
        IEmailActivityRepository activity,
        IMailboxAccess access,
        MailboxConnectorResolver connectors,
        ITenantProvider tenant,
        TimeProvider clock,
        ILogger<EmailSourceService> logger,
        IOptions<EmailIntakeOptions> options,
        IEmailImportLedger ledger)
    {
        _microsoftReadOnly = options.Value.OAuth.Microsoft.ReadOnly;
        _ledger = ledger;
        _sources = sources;
        _activity = activity;
        _access = access;
        _connectors = connectors;
        _tenant = tenant;
        _clock = clock;
        _logger = logger;
    }

    private Guid TenantId => _tenant.GetTenantId();

    public async Task<IReadOnlyList<EmailSourceDto>> ListAsync(CancellationToken cancellationToken = default) =>
        (await _sources.ListAsync(TenantId, cancellationToken)).OrderBy(s => s.CreatedOn).Select(EmailSourceDto.From).ToArray();

    public async Task<EmailSourceDto> GetAsync(Guid id, CancellationToken cancellationToken = default) =>
        EmailSourceDto.From(await RequireAsync(id, cancellationToken));

    public async Task<EmailSourceDto> CreateAsync(EmailSourceRequest request, CancellationToken cancellationToken = default)
    {
        var settings = await WithSignedInAccountAsync(ToSettings(request), cancellationToken);
        EnforceReadOnly(settings);
        var source = EmailSource.Create(TenantId, settings, _clock.GetUtcNow());
        await _sources.SaveAsync(source, cancellationToken);
        _logger.LogInformation("Email source {SourceId} ({Type}) created.", source.Id, source.Type);
        return EmailSourceDto.From(source);
    }

    public async Task<EmailSourceDto> UpdateAsync(Guid id, EmailSourceRequest request, CancellationToken cancellationToken = default)
    {
        var source = await RequireAsync(id, cancellationToken);
        var settings = ToSettings(request);
        if (settings.Type != source.Type)
        {
            throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("type", "The type of an existing source cannot change. Add a new source instead.") });
        }

        // Live mode: no new connection means "keep the current sign-in".
        if (_access.Mode == EmailIntakeOptions.LiveMode && settings.ConnectionId is null)
        {
            settings = settings with { ConnectionId = source.ConnectionId, Account = source.Account };
        }

        var signInChanged = settings.ConnectionId != source.ConnectionId || !string.Equals(settings.Account.Trim(), source.Account, StringComparison.OrdinalIgnoreCase);
        if (signInChanged)
        {
            settings = await WithSignedInAccountAsync(settings, cancellationToken);
        }

        EnforceReadOnly(settings);
        var previousConnection = source.ConnectionId;
        source.Update(settings, _clock.GetUtcNow());
        await _sources.SaveAsync(source, cancellationToken);
        if (previousConnection is not null && previousConnection != source.ConnectionId)
        {
            await _access.ReleaseAsync(TenantId, previousConnection, cancellationToken);
        }

        return EmailSourceDto.From(source);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var source = await RequireAsync(id, cancellationToken);
        if (!await _sources.DeleteAsync(TenantId, id, cancellationToken))
        {
            throw new EmailSourceNotFoundException(id);
        }

        await _access.ReleaseAsync(TenantId, source.ConnectionId, cancellationToken);
        await _ledger.ForgetSourceAsync(id, cancellationToken);
        _logger.LogInformation("Email source {SourceId} deleted and its sign-in removed.", id);
    }

    public Task<EmailSourceDto> PauseAsync(Guid id, CancellationToken cancellationToken = default) =>
        ChangeAsync(id, s => s.Pause(_clock.GetUtcNow()), cancellationToken);

    public Task<EmailSourceDto> ResumeAsync(Guid id, CancellationToken cancellationToken = default) =>
        ChangeAsync(id, s => s.Resume(_clock.GetUtcNow()), cancellationToken);

    /// <summary>Sign in again. Live mode passes the new connection from the popup; fake mode passes the account.</summary>
    public async Task<EmailSourceDto> ReconnectAsync(Guid id, string? account, Guid? connectionId, CancellationToken cancellationToken = default)
    {
        var source = await RequireAsync(id, cancellationToken);
        MailboxCredential credential;
        try
        {
            credential = await _access.ResolveAsync(TenantId, source.Type, string.IsNullOrWhiteSpace(account) ? source.Account : account, connectionId, cancellationToken);
        }
        catch (MailboxAuthenticationException ex)
        {
            throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("account", ex.Message) });
        }

        var previousConnection = source.ConnectionId;
        source.Reconnect(credential.Account, connectionId, _clock.GetUtcNow());
        await _sources.SaveAsync(source, cancellationToken);
        if (previousConnection is not null && previousConnection != connectionId)
        {
            await _access.ReleaseAsync(TenantId, previousConnection, cancellationToken);
        }

        return EmailSourceDto.From(source);
    }

    /// <summary>Checks sign-in, mailbox access, the watched folder and the target folders. Missing target folders are created.</summary>
    public async Task<EmailConnectionTestResultDto> TestAsync(EmailSourceRequest request, CancellationToken cancellationToken = default)
    {
        var checks = new List<EmailConnectionCheckDto>();
        var type = ParseType(request.Type);
        if (type is null || (string.IsNullOrWhiteSpace(request.Account) && request.ConnectionId is null))
        {
            checks.Add(new EmailConnectionCheckDto("Authentication", false, "Sign in first."));
            return new EmailConnectionTestResultDto(false, checks, _access.Mode);
        }

        var connector = _connectors.Get(type.Value);
        MailboxCredential credential;
        try
        {
            credential = await _access.ResolveAsync(TenantId, type.Value, request.Account, request.ConnectionId, cancellationToken);
            checks.Add(new EmailConnectionCheckDto("Authentication", true, credential.Account));
        }
        catch (Exception ex) when (ex is MailboxAuthenticationException or MailboxTransientException)
        {
            checks.Add(new EmailConnectionCheckDto("Authentication", false, ex.Message));
            return new EmailConnectionTestResultDto(false, checks, _access.Mode);
        }

        var mailbox = type == EmailSourceType.Microsoft365 && !string.IsNullOrWhiteSpace(request.MailboxAddress) ? request.MailboxAddress.Trim() : credential.Account;
        IReadOnlyList<string> folders;
        try
        {
            folders = await connector.ListFoldersAsync(credential, mailbox, cancellationToken);
            checks.Add(new EmailConnectionCheckDto("Mailbox access", true, mailbox));
        }
        catch (Exception ex) when (ex is MailboxAccessException or MailboxAuthenticationException or MailboxTransientException)
        {
            checks.Add(new EmailConnectionCheckDto("Mailbox access", false, ex.Message));
            return new EmailConnectionTestResultDto(false, checks, _access.Mode);
        }

        var watched = string.IsNullOrWhiteSpace(request.Folder) ? "Inbox" : request.Folder.Trim();
        var hasWatched = folders.Contains(watched, StringComparer.OrdinalIgnoreCase);
        checks.Add(new EmailConnectionCheckDto(type == EmailSourceType.Gmail ? "Label to watch" : "Folder to watch", hasWatched, hasWatched ? watched : $"'{watched}' was not found."));

        var action = ParseAction(request.AfterImport);
        if (action == AfterImportAction.LeaveInMailbox)
        {
            // Read-only access: nothing is created or moved in the mailbox.
            checks.Add(new EmailConnectionCheckDto("After import", true, "Read-only access: emails stay in the mailbox."));
            return new EmailConnectionTestResultDto(checks.All(c => c.Passed), checks, _access.Mode);
        }

        var targets = new List<string>();
        if (action is { } a && EmailIntakeRules.RequiresImportedFolder(a) && !string.IsNullOrWhiteSpace(request.ImportedFolder)) targets.Add(request.ImportedFolder.Trim());
        var failed = string.IsNullOrWhiteSpace(request.FailedFolder) ? EmailIntakeRules.DefaultFailedFolder(type.Value) : request.FailedFolder.Trim();
        targets.Add(failed);
        foreach (var target in targets.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var name = string.Equals(target, failed, StringComparison.OrdinalIgnoreCase) ? (type == EmailSourceType.Gmail ? "Failure label" : "Failure folder") : "Imported folder";
            try
            {
                var existed = folders.Contains(target, StringComparer.OrdinalIgnoreCase);
                await connector.EnsureFolderAsync(credential, mailbox, target, cancellationToken);
                checks.Add(new EmailConnectionCheckDto(name, true, existed ? target : $"{target} (created)"));
            }
            catch (Exception ex) when (ex is MailboxAccessException or MailboxAuthenticationException or MailboxTransientException)
            {
                checks.Add(new EmailConnectionCheckDto(name, false, ex.Message));
            }
        }

        return new EmailConnectionTestResultDto(checks.All(c => c.Passed), checks, _access.Mode);
    }

    public async Task<IReadOnlyList<string>> ListFoldersAsync(string type, string? account, Guid? connectionId, string? mailbox, CancellationToken cancellationToken = default)
    {
        var parsed = ParseType(type) ?? throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("type", "Choose Microsoft 365 or Gmail.") });
        if (string.IsNullOrWhiteSpace(account) && connectionId is null)
        {
            throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("account", "Sign in first.") });
        }

        var credential = await _access.ResolveAsync(TenantId, parsed, account, connectionId, cancellationToken);
        var target = parsed == EmailSourceType.Microsoft365 && !string.IsNullOrWhiteSpace(mailbox) ? mailbox.Trim() : credential.Account;
        return await _connectors.Get(parsed).ListFoldersAsync(credential, target, cancellationToken);
    }

    public async Task<EmailActivityPageDto> ListActivityAsync(Guid? sourceId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, MaxActivityPageSize);
        var (items, total) = await _activity.ListAsync(TenantId, sourceId, page, pageSize, cancellationToken);
        return new EmailActivityPageDto(items.Select(EmailActivityDto.Create).ToArray(), page, pageSize, total);
    }

    internal async Task<EmailSource> RequireAsync(Guid id, CancellationToken cancellationToken) =>
        await _sources.GetAsync(TenantId, id, cancellationToken) ?? throw new EmailSourceNotFoundException(id);

    private async Task<EmailSourceDto> ChangeAsync(Guid id, Action<EmailSource> change, CancellationToken cancellationToken)
    {
        var source = await RequireAsync(id, cancellationToken);
        change(source);
        await _sources.SaveAsync(source, cancellationToken);
        return EmailSourceDto.From(source);
    }

    /// <summary>
    /// Read-only testing mode (EmailIntake:OAuth:Microsoft:ReadOnly): Microsoft 365 sources must use "Leave in mailbox" and their own
    /// mailbox (no Mail.ReadWrite or shared-mailbox permission). "Leave in mailbox" is refused when the mode is off.
    /// </summary>
    private void EnforceReadOnly(EmailSourceSettings settings)
    {
        var errors = new List<EmailSourceValidationError>();
        var readOnly = _microsoftReadOnly && settings.Type == EmailSourceType.Microsoft365;
        if (readOnly && settings.AfterImport != AfterImportAction.LeaveInMailbox)
        {
            errors.Add(new EmailSourceValidationError("afterImport", "Microsoft 365 has read-only access on this server. Choose \"Leave in mailbox\"."));
        }
        else if (!readOnly && settings.AfterImport == AfterImportAction.LeaveInMailbox)
        {
            errors.Add(new EmailSourceValidationError("afterImport", "\"Leave in mailbox\" is available only when Microsoft 365 read-only access is turned on."));
        }

        if (readOnly && !string.IsNullOrWhiteSpace(settings.Account) && !string.IsNullOrWhiteSpace(settings.MailboxAddress)
            && !string.Equals(settings.MailboxAddress.Trim(), settings.Account.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            errors.Add(new EmailSourceValidationError("mailboxAddress", "Read-only access covers your own mailbox only. Use the signed-in address."));
        }

        if (errors.Count > 0)
        {
            throw new EmailSourceValidationException(errors);
        }
    }

    /// <summary>Resolves the sign-in and takes the account from it, so a client can never claim another mailbox owner.</summary>
    private async Task<EmailSourceSettings> WithSignedInAccountAsync(EmailSourceSettings settings, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(settings.Account) && settings.ConnectionId is null)
        {
            return settings; // the aggregate reports "Sign in first."
        }

        try
        {
            var credential = await _access.ResolveAsync(TenantId, settings.Type, settings.Account, settings.ConnectionId, cancellationToken);
            return settings with { Account = credential.Account };
        }
        catch (Exception ex) when (ex is MailboxAuthenticationException or MailboxTransientException)
        {
            throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("account", ex.Message) });
        }
    }

    public static EmailSourceSettings ToSettings(EmailSourceRequest r)
    {
        var errors = new List<EmailSourceValidationError>();
        var type = ParseType(r.Type);
        if (type is null) errors.Add(new EmailSourceValidationError("type", "Choose Microsoft 365 or Gmail."));
        var resolvedType = type ?? EmailSourceType.Microsoft365;

        AfterImportAction action;
        if (string.IsNullOrWhiteSpace(r.AfterImport))
        {
            action = EmailIntakeRules.AllowedActions(resolvedType, r.OnlyUnread)[0];
        }
        else if (ParseAction(r.AfterImport) is { } parsed)
        {
            action = parsed;
        }
        else
        {
            errors.Add(new EmailSourceValidationError("afterImport", "Choose an after-import action."));
            action = EmailIntakeRules.AllowedActions(resolvedType, r.OnlyUnread)[0];
        }

        if (errors.Count > 0)
        {
            throw new EmailSourceValidationException(errors);
        }

        return new EmailSourceSettings(
            r.Name ?? string.Empty,
            resolvedType,
            r.Account ?? string.Empty,
            r.MailboxAddress,
            string.IsNullOrWhiteSpace(r.Folder) ? "Inbox" : r.Folder,
            EmailIntakeRules.ParseSenders(r.AllowedSenders),
            r.SubjectContains,
            r.OnlyUnread,
            r.IgnoreInlineImages,
            action,
            r.ImportedFolder,
            r.FailedFolder ?? string.Empty,
            r.MaxRetries,
            r.PollIntervalMinutes,
            r.Enabled,
            r.ConnectionId);
    }

    private static EmailSourceType? ParseType(string? value) =>
        Enum.TryParse<EmailSourceType>(value, ignoreCase: true, out var type) && Enum.IsDefined(type) ? type : null;

    private static AfterImportAction? ParseAction(string? value) =>
        Enum.TryParse<AfterImportAction>(value, ignoreCase: true, out var action) && Enum.IsDefined(action) ? action : null;
}
~~~~

---

When every file above is done, continue with Part 4.
