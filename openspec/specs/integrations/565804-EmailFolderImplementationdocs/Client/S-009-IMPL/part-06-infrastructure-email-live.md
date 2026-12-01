# Email and folder intake implementation guide, server (bold-idp-server) — Part 6 of 10: Email intake infrastructure (Microsoft Graph, Gmail and OAuth providers)

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Real Microsoft 365 (Graph) and Gmail connectors and the Microsoft and Google OAuth providers, including the Microsoft read-only mode.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Infrastructure/EmailIntake/LiveMailboxConnectors.cs` | CREATE | 400 |
| 2 | `src/BoldIdp.Infrastructure/EmailIntake/OAuthProviders.cs` | CREATE | 269 |

---

### 1. CREATE `src/BoldIdp.Infrastructure/EmailIntake/LiveMailboxConnectors.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **400 lines**.

~~~~csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;

namespace BoldIdp.Infrastructure.EmailIntake;

/// <summary>HTTP plumbing shared by the Graph and Gmail connectors: bearer token, one throttling retry, error mapping.</summary>
public abstract class LiveMailboxConnectorBase : IMailboxConnector
{
    public const string HttpClientName = "BoldIdp.EmailIntake.Mail";

    /// <summary>Messages read per poll; the rest are picked up by the next poll.</summary>
    protected const int MessagesPerPoll = 50;

    private static readonly TimeSpan MaxRetryAfter = TimeSpan.FromSeconds(10);
    private readonly IHttpClientFactory _http;

    protected LiveMailboxConnectorBase(IHttpClientFactory http) => _http = http;

    public abstract EmailSourceType Type { get; }

    public abstract Task<IReadOnlyList<string>> ListFoldersAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken = default);

    public abstract Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default);

    public abstract Task ApplyAfterImportAsync(MailboxCredential credential, string mailbox, string folder, string messageId, AfterImportAction action, string? importedFolder, CancellationToken cancellationToken = default);

    public abstract Task MoveAsync(MailboxCredential credential, string mailbox, string fromFolder, string messageId, string toFolder, CancellationToken cancellationToken = default);

    public abstract Task EnsureFolderAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken = default);

    protected async Task<JsonElement> SendJsonAsync(MailboxCredential credential, HttpMethod method, string url, object? body, string what, CancellationToken cancellationToken)
    {
        var bytes = await SendAsync(credential, method, url, body, what, cancellationToken);
        return bytes.Length == 0 ? default : JsonDocument.Parse(bytes).RootElement.Clone();
    }

    protected async Task<byte[]> SendAsync(MailboxCredential credential, HttpMethod method, string url, object? body, string what, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            using var request = new HttpRequestMessage(method, url);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", credential.AccessToken);
            if (body is not null)
            {
                request.Content = JsonContent.Create(body);
            }

            HttpResponseMessage response;
            try
            {
                response = await _http.CreateClient(HttpClientName).SendAsync(request, cancellationToken);
            }
            catch (HttpRequestException)
            {
                throw new MailboxTransientException($"{Type} could not be reached.");
            }
            catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                throw new MailboxTransientException($"{Type} did not answer in time.");
            }

            using (response)
            {
                if (response.IsSuccessStatusCode)
                {
                    return await response.Content.ReadAsByteArrayAsync(cancellationToken);
                }

                var status = (int)response.StatusCode;
                if ((response.StatusCode == HttpStatusCode.TooManyRequests || status == 503) && attempt == 0)
                {
                    var wait = response.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(2);
                    if (wait <= MaxRetryAfter)
                    {
                        await Task.Delay(wait, cancellationToken);
                        continue;
                    }
                }

                throw status switch
                {
                    401 => (Exception)new MailboxAuthenticationException("Sign-in expired. The account's password changed or access was revoked. Sign in again."),
                    403 => new MailboxAccessException($"No permission to {what}. Shared mailboxes need Full Access for the signed-in account."),
                    404 => new MailboxAccessException($"Could not {what}: not found."),
                    429 or >= 500 => new MailboxTransientException($"{Type} is busy ({status}) while trying to {what}."),
                    _ => new MailboxAccessException($"Could not {what} ({status}).")
                };
            }
        }
    }

    protected static string Str(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? string.Empty : string.Empty;

    protected static IEnumerable<JsonElement> Array(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array ? v.EnumerateArray() : Enumerable.Empty<JsonElement>();

    protected static string Escape(string value) => Uri.EscapeDataString(value);
}

/// <summary>Microsoft 365 mailbox through Microsoft Graph (delegated Mail.ReadWrite / Mail.ReadWrite.Shared).</summary>
public sealed class GraphMailboxConnector : LiveMailboxConnectorBase
{
    private const string Graph = "https://graph.microsoft.com/v1.0";
    private const int MaxFolderDepth = 3;

    public GraphMailboxConnector(IHttpClientFactory http) : base(http) { }

    public override EmailSourceType Type => EmailSourceType.Microsoft365;

    private static string Root(string mailbox) => $"{Graph}/users/{Escape(mailbox.Trim())}";

    public override async Task<IReadOnlyList<string>> ListFoldersAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken = default) =>
        (await FolderMapAsync(credential, mailbox, cancellationToken)).Keys
            .OrderBy(k => k.Equals("Inbox", StringComparison.OrdinalIgnoreCase) ? 0 : 1).ThenBy(k => k, StringComparer.OrdinalIgnoreCase).ToArray();

    public override async Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default)
    {
        var folderId = await FolderIdAsync(credential, mailbox, folder, cancellationToken);
        var url = $"{Root(mailbox)}/mailFolders/{Escape(folderId)}/messages?$top={MessagesPerPoll}&$select=id,subject,from,receivedDateTime,isRead,hasAttachments"
            + (onlyUnread ? "&$filter=" + Escape("isRead eq false") : string.Empty);
        var page = await SendJsonAsync(credential, HttpMethod.Get, url, null, $"read '{folder}'", cancellationToken);

        var messages = new List<MailMessage>();
        foreach (var m in Array(page, "value"))
        {
            var id = Str(m, "id");
            var from = m.TryGetProperty("from", out var f) && f.TryGetProperty("emailAddress", out var fa) ? Str(fa, "address") : string.Empty;
            var received = DateTimeOffset.TryParse(Str(m, "receivedDateTime"), out var r) ? r : DateTimeOffset.UtcNow;
            var isRead = m.TryGetProperty("isRead", out var ir) && ir.ValueKind == JsonValueKind.True;
            var hasAttachments = m.TryGetProperty("hasAttachments", out var ha) && ha.ValueKind == JsonValueKind.True;
            var attachments = hasAttachments ? await AttachmentsAsync(credential, mailbox, id, cancellationToken) : System.Array.Empty<MailAttachment>();
            messages.Add(new MailMessage(id, from, Str(m, "subject"), received, isRead, attachments));
        }

        return messages;
    }

    private async Task<IReadOnlyList<MailAttachment>> AttachmentsAsync(MailboxCredential credential, string mailbox, string messageId, CancellationToken cancellationToken)
    {
        var list = await SendJsonAsync(credential, HttpMethod.Get, $"{Root(mailbox)}/messages/{Escape(messageId)}/attachments", null, "read attachments", cancellationToken);
        var attachments = new List<MailAttachment>();
        foreach (var a in Array(list, "value"))
        {
            // Only file attachments carry documents; attached emails (itemAttachment) and links (referenceAttachment) are skipped.
            if (!string.Equals(Str(a, "@odata.type"), "#microsoft.graph.fileAttachment", StringComparison.Ordinal))
            {
                continue;
            }

            var content = Str(a, "contentBytes");
            var bytes = content.Length > 0
                ? Convert.FromBase64String(content)
                : await SendAsync(credential, HttpMethod.Get, $"{Root(mailbox)}/messages/{Escape(messageId)}/attachments/{Escape(Str(a, "id"))}/$value", null, "download an attachment", cancellationToken);
            var isInline = a.TryGetProperty("isInline", out var inl) && inl.ValueKind == JsonValueKind.True;
            attachments.Add(new MailAttachment(Str(a, "name"), Str(a, "contentType"), bytes, isInline));
        }

        return attachments;
    }

    public override async Task ApplyAfterImportAsync(MailboxCredential credential, string mailbox, string folder, string messageId, AfterImportAction action, string? importedFolder, CancellationToken cancellationToken = default)
    {
        if (action is AfterImportAction.MarkRead or AfterImportAction.MarkReadAndMove)
        {
            await SendAsync(credential, HttpMethod.Patch, $"{Root(mailbox)}/messages/{Escape(messageId)}", new { isRead = true }, "mark the email as read", cancellationToken);
        }

        string? destination = action switch
        {
            AfterImportAction.MarkReadAndMove or AfterImportAction.Move => await FolderIdAsync(credential, mailbox, importedFolder ?? throw new MailboxAccessException("No folder for imported emails."), cancellationToken),
            AfterImportAction.MoveToDeletedItems => "deleteditems",
            AfterImportAction.MarkRead => null,
            _ => throw new MailboxAccessException($"{action} is not a Microsoft 365 action.")
        };

        if (destination is not null)
        {
            await SendAsync(credential, HttpMethod.Post, $"{Root(mailbox)}/messages/{Escape(messageId)}/move", new { destinationId = destination }, "move the email", cancellationToken);
        }
    }

    public override async Task MoveAsync(MailboxCredential credential, string mailbox, string fromFolder, string messageId, string toFolder, CancellationToken cancellationToken = default)
    {
        var destination = await FolderIdAsync(credential, mailbox, toFolder, cancellationToken);
        await SendAsync(credential, HttpMethod.Post, $"{Root(mailbox)}/messages/{Escape(messageId)}/move", new { destinationId = destination }, "move the email", cancellationToken);
    }

    public override async Task EnsureFolderAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken = default)
    {
        var map = await FolderMapAsync(credential, mailbox, cancellationToken);
        string? parentId = null;
        var path = string.Empty;
        foreach (var segment in Segments(folder))
        {
            path = path.Length == 0 ? segment : path + "/" + segment;
            if (map.TryGetValue(path, out var existing))
            {
                parentId = existing;
                continue;
            }

            var url = parentId is null ? $"{Root(mailbox)}/mailFolders" : $"{Root(mailbox)}/mailFolders/{Escape(parentId)}/childFolders";
            var created = await SendJsonAsync(credential, HttpMethod.Post, url, new { displayName = segment }, $"create the folder '{path}'", cancellationToken);
            parentId = Str(created, "id");
            map[path] = parentId;
        }
    }

    private async Task<string> FolderIdAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken)
    {
        var map = await FolderMapAsync(credential, mailbox, cancellationToken);
        var key = string.Join("/", Segments(folder));
        return map.TryGetValue(key, out var id) ? id : throw new MailboxAccessException($"The folder '{folder}' was not found.");
    }

    /// <summary>Folder path ("Inbox/Invoices") to id, up to <see cref="MaxFolderDepth"/> levels.</summary>
    private async Task<Dictionary<string, string>> FolderMapAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var pending = new Queue<(string? ParentId, string Prefix, int Depth)>();
        pending.Enqueue((null, string.Empty, 1));
        while (pending.Count > 0)
        {
            var (parentId, prefix, depth) = pending.Dequeue();
            var url = (parentId is null ? $"{Root(mailbox)}/mailFolders" : $"{Root(mailbox)}/mailFolders/{Escape(parentId)}/childFolders")
                + "?$top=100&$select=id,displayName,childFolderCount";
            var page = await SendJsonAsync(credential, HttpMethod.Get, url, null, $"open the mailbox {mailbox}", cancellationToken);
            foreach (var f in Array(page, "value"))
            {
                var path = prefix.Length == 0 ? Str(f, "displayName") : prefix + "/" + Str(f, "displayName");
                map[path] = Str(f, "id");
                if (depth < MaxFolderDepth && f.TryGetProperty("childFolderCount", out var c) && c.TryGetInt32(out var count) && count > 0)
                {
                    pending.Enqueue((Str(f, "id"), path, depth + 1));
                }
            }
        }

        return map;
    }

    private static string[] Segments(string folder) => folder.Split('/', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

/// <summary>Gmail mailbox through the Gmail API (gmail.modify). Folders are labels; "Inbox" is the INBOX system label.</summary>
public sealed class GmailMailboxConnector : LiveMailboxConnectorBase
{
    private const string Root = "https://gmail.googleapis.com/gmail/v1/users/me";
    private const string Inbox = "INBOX";
    private const string Unread = "UNREAD";

    public GmailMailboxConnector(IHttpClientFactory http) : base(http) { }

    public override EmailSourceType Type => EmailSourceType.Gmail;

    public override async Task<IReadOnlyList<string>> ListFoldersAsync(MailboxCredential credential, string mailbox, CancellationToken cancellationToken = default) =>
        (await LabelMapAsync(credential, cancellationToken)).Keys
            .OrderBy(k => k.Equals("Inbox", StringComparison.OrdinalIgnoreCase) ? 0 : 1).ThenBy(k => k, StringComparer.OrdinalIgnoreCase).ToArray();

    public override async Task<IReadOnlyList<MailMessage>> GetMessagesAsync(MailboxCredential credential, string mailbox, string folder, bool onlyUnread, CancellationToken cancellationToken = default)
    {
        var labelId = await LabelIdAsync(credential, folder, cancellationToken);
        var url = $"{Root}/messages?labelIds={Escape(labelId)}&maxResults={MessagesPerPoll}" + (onlyUnread ? "&q=" + Escape("is:unread") : string.Empty);
        var list = await SendJsonAsync(credential, HttpMethod.Get, url, null, $"read the label '{folder}'", cancellationToken);

        var messages = new List<MailMessage>();
        foreach (var item in Array(list, "messages"))
        {
            var id = Str(item, "id");
            var full = await SendJsonAsync(credential, HttpMethod.Get, $"{Root}/messages/{Escape(id)}?format=full", null, "read an email", cancellationToken);
            var labels = Array(full, "labelIds").Select(l => l.GetString()).ToHashSet(StringComparer.Ordinal);
            var payload = full.TryGetProperty("payload", out var p) ? p : default;
            var received = long.TryParse(Str(full, "internalDate"), out var ms) ? DateTimeOffset.FromUnixTimeMilliseconds(ms) : DateTimeOffset.UtcNow;

            var attachments = new List<MailAttachment>();
            foreach (var part in Parts(payload))
            {
                var fileName = Str(part, "filename");
                if (fileName.Length == 0 || !part.TryGetProperty("body", out var body))
                {
                    continue;
                }

                var data = Str(body, "data");
                var attachmentId = Str(body, "attachmentId");
                if (data.Length == 0 && attachmentId.Length > 0)
                {
                    var downloaded = await SendJsonAsync(credential, HttpMethod.Get, $"{Root}/messages/{Escape(id)}/attachments/{Escape(attachmentId)}", null, "download an attachment", cancellationToken);
                    data = Str(downloaded, "data");
                }

                var disposition = Header(part, "Content-Disposition");
                var isInline = disposition.StartsWith("inline", StringComparison.OrdinalIgnoreCase) || (Header(part, "Content-ID").Length > 0 && !disposition.StartsWith("attachment", StringComparison.OrdinalIgnoreCase));
                attachments.Add(new MailAttachment(fileName, Str(part, "mimeType"), FromBase64Url(data), isInline));
            }

            messages.Add(new MailMessage(id, Address(Header(payload, "From")), Header(payload, "Subject"), received, !labels.Contains(Unread), attachments));
        }

        return messages;
    }

    public override async Task ApplyAfterImportAsync(MailboxCredential credential, string mailbox, string folder, string messageId, AfterImportAction action, string? importedFolder, CancellationToken cancellationToken = default)
    {
        if (action == AfterImportAction.MoveToTrash)
        {
            await SendAsync(credential, HttpMethod.Post, $"{Root}/messages/{Escape(messageId)}/trash", null, "move the email to Trash", cancellationToken);
            return;
        }

        var watched = await LabelIdAsync(credential, folder, cancellationToken);
        var remove = action switch
        {
            AfterImportAction.MarkRead => new[] { Unread },
            // Archive takes the email out of the watched label (and Inbox), so it is not picked up again.
            AfterImportAction.MarkReadAndArchive => new[] { Unread, watched, Inbox },
            AfterImportAction.Archive => new[] { watched, Inbox },
            _ => throw new MailboxAccessException($"{action} is not a Gmail action.")
        };
        await ModifyAsync(credential, messageId, System.Array.Empty<string>(), remove.Distinct().ToArray(), cancellationToken);
    }

    public override async Task MoveAsync(MailboxCredential credential, string mailbox, string fromFolder, string messageId, string toFolder, CancellationToken cancellationToken = default)
    {
        var from = await LabelIdAsync(credential, fromFolder, cancellationToken);
        var to = await LabelIdAsync(credential, toFolder, cancellationToken);
        await ModifyAsync(credential, messageId, new[] { to }, new[] { from, Inbox }.Where(l => l != to).Distinct().ToArray(), cancellationToken);
    }

    public override async Task EnsureFolderAsync(MailboxCredential credential, string mailbox, string folder, CancellationToken cancellationToken = default)
    {
        if ((await LabelMapAsync(credential, cancellationToken)).ContainsKey(folder.Trim()))
        {
            return;
        }

        await SendAsync(credential, HttpMethod.Post, $"{Root}/labels", new { name = folder.Trim(), labelListVisibility = "labelShow", messageListVisibility = "show" }, $"create the label '{folder}'", cancellationToken);
    }

    private Task ModifyAsync(MailboxCredential credential, string messageId, string[] add, string[] remove, CancellationToken cancellationToken) =>
        SendAsync(credential, HttpMethod.Post, $"{Root}/messages/{Escape(messageId)}/modify", new { addLabelIds = add, removeLabelIds = remove }, "update the email labels", cancellationToken);

    private async Task<string> LabelIdAsync(MailboxCredential credential, string folder, CancellationToken cancellationToken) =>
        (await LabelMapAsync(credential, cancellationToken)).TryGetValue(folder.Trim(), out var id) ? id : throw new MailboxAccessException($"The label '{folder}' was not found.");

    /// <summary>Label name to id: "Inbox" plus the user's own labels (other system labels are hidden).</summary>
    private async Task<Dictionary<string, string>> LabelMapAsync(MailboxCredential credential, CancellationToken cancellationToken)
    {
        var json = await SendJsonAsync(credential, HttpMethod.Get, $"{Root}/labels", null, "read the Gmail labels", cancellationToken);
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) { ["Inbox"] = Inbox };
        foreach (var label in Array(json, "labels"))
        {
            if (string.Equals(Str(label, "type"), "user", StringComparison.OrdinalIgnoreCase))
            {
                map[Str(label, "name")] = Str(label, "id");
            }
        }

        return map;
    }

    private static IEnumerable<JsonElement> Parts(JsonElement part)
    {
        if (part.ValueKind != JsonValueKind.Object)
        {
            yield break;
        }

        yield return part;
        foreach (var child in Array(part, "parts"))
        {
            foreach (var nested in Parts(child))
            {
                yield return nested;
            }
        }
    }

    private static string Header(JsonElement part, string name) =>
        Array(part, "headers").Where(h => string.Equals(Str(h, "name"), name, StringComparison.OrdinalIgnoreCase)).Select(h => Str(h, "value")).FirstOrDefault() ?? string.Empty;

    private static string Address(string from) =>
        System.Net.Mail.MailAddress.TryCreate(from, out var parsed) ? parsed.Address : from;

    private static byte[] FromBase64Url(string data)
    {
        if (string.IsNullOrEmpty(data))
        {
            return System.Array.Empty<byte>();
        }

        var s = data.Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(s.PadRight(s.Length + ((4 - s.Length % 4) % 4), '='));
    }
}
~~~~

### 2. CREATE `src/BoldIdp.Infrastructure/EmailIntake/OAuthProviders.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **269 lines**.

~~~~csharp
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using Microsoft.Extensions.Options;

namespace BoldIdp.Infrastructure.EmailIntake;

/// <summary>Token endpoint calls shared by the Microsoft and Google providers. Tokens are never logged.</summary>
public abstract class OAuthProviderBase : IMailboxOAuthProvider
{
    public const string HttpClientName = "BoldIdp.EmailIntake.OAuth";

    private readonly IHttpClientFactory _http;

    protected OAuthProviderBase(IHttpClientFactory http) => _http = http;

    public abstract EmailSourceType Type { get; }

    public abstract string RouteName { get; }

    public abstract bool IsConfigured { get; }

    protected abstract string TokenEndpoint { get; }

    protected abstract OAuthClientOptions Client { get; }

    public abstract string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri);

    public abstract Task<string> GetAccountAsync(string accessToken, CancellationToken cancellationToken = default);

    public virtual Task RevokeAsync(string refreshToken, CancellationToken cancellationToken = default) => Task.CompletedTask;

    /// <summary>Scope the user must have granted; checked after the code exchange because consent screens let users untick scopes.</summary>
    protected abstract string RequiredScope { get; }

    protected virtual IEnumerable<KeyValuePair<string, string>> RefreshExtras() => Array.Empty<KeyValuePair<string, string>>();

    public async Task<OAuthTokenResult> ExchangeCodeAsync(string code, string codeVerifier, string redirectUri, CancellationToken cancellationToken = default)
    {
        var result = await PostTokenAsync(new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code",
            ["client_id"] = Client.ClientId ?? string.Empty,
            ["client_secret"] = Client.ClientSecret ?? string.Empty,
            ["code"] = code,
            ["redirect_uri"] = redirectUri,
            ["code_verifier"] = codeVerifier
        }, cancellationToken);

        if (!result.Scopes.Split(' ', StringSplitOptions.RemoveEmptyEntries).Any(s => s.EndsWith(RequiredScope, StringComparison.OrdinalIgnoreCase)))
        {
            throw new OAuthSignInException($"Bold IDP needs mail permission ({RequiredScope}). Sign in again and allow all requested permissions.");
        }

        return result;
    }

    public Task<OAuthTokenResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            throw new MailboxAuthenticationException("The saved sign-in can no longer be read. Sign in again.");
        }

        var form = new Dictionary<string, string>
        {
            ["grant_type"] = "refresh_token",
            ["client_id"] = Client.ClientId ?? string.Empty,
            ["client_secret"] = Client.ClientSecret ?? string.Empty,
            ["refresh_token"] = refreshToken
        };
        foreach (var extra in RefreshExtras()) form[extra.Key] = extra.Value;
        return PostTokenAsync(form, cancellationToken);
    }

    protected HttpClient CreateClient() => _http.CreateClient(HttpClientName);

    protected async Task<JsonElement> GetJsonAsync(string url, string accessToken, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await CreateClient().SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            // Include the provider's own explanation (for example "Gmail API has not been used in project ... or it is disabled").
            string? reason = null;
            try
            {
                var error = JsonDocument.Parse(body).RootElement.GetProperty("error");
                reason = error.ValueKind == JsonValueKind.Object && error.TryGetProperty("message", out var m) ? m.GetString() : error.ToString();
            }
            catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
            {
            }

            throw response.StatusCode == HttpStatusCode.Unauthorized
                ? (Exception)new MailboxAuthenticationException("The sign-in was rejected.")
                : new OAuthSignInException($"Reading the signed-in account failed ({(int)response.StatusCode})" + (string.IsNullOrWhiteSpace(reason) ? "." : $": {reason}"));
        }

        return JsonDocument.Parse(body).RootElement.Clone();
    }

    private async Task<OAuthTokenResult> PostTokenAsync(Dictionary<string, string> form, CancellationToken cancellationToken)
    {
        HttpResponseMessage response;
        try
        {
            response = await CreateClient().PostAsync(TokenEndpoint, new FormUrlEncodedContent(form), cancellationToken);
        }
        catch (HttpRequestException)
        {
            throw new MailboxTransientException($"{Type} sign-in service could not be reached.");
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            JsonElement json;
            try
            {
                json = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body).RootElement.Clone();
            }
            catch (JsonException)
            {
                json = JsonDocument.Parse("{}").RootElement.Clone();
            }

            if (!response.IsSuccessStatusCode)
            {
                var error = json.TryGetProperty("error", out var e) ? e.GetString() : null;
                if ((int)response.StatusCode >= 500 || response.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    throw new MailboxTransientException($"{Type} sign-in service is busy ({(int)response.StatusCode}).");
                }

                // invalid_grant: expired, revoked or password changed. interaction_required: MFA/conditional access needs the user.
                throw new MailboxAuthenticationException(error is "invalid_grant" or "interaction_required" or "consent_required"
                    ? "Sign-in expired. The account's password changed or access was revoked. Sign in again."
                    : $"Sign-in failed ({error ?? ((int)response.StatusCode).ToString(System.Globalization.CultureInfo.InvariantCulture)}).");
            }

            var accessToken = json.TryGetProperty("access_token", out var at) ? at.GetString() : null;
            if (string.IsNullOrWhiteSpace(accessToken))
            {
                throw new MailboxAuthenticationException("The sign-in service returned no access token.");
            }

            return new OAuthTokenResult(
                accessToken,
                json.TryGetProperty("expires_in", out var exp) && exp.TryGetInt32(out var seconds) ? seconds : 3600,
                json.TryGetProperty("refresh_token", out var rt) ? rt.GetString() : null,
                json.TryGetProperty("scope", out var sc) ? sc.GetString() ?? string.Empty : string.Empty);
        }
    }

    protected static string Query(IEnumerable<KeyValuePair<string, string>> values) =>
        string.Join("&", values.Select(v => Uri.EscapeDataString(v.Key) + "=" + Uri.EscapeDataString(v.Value)));
}

/// <summary>Microsoft identity platform v2.0 with delegated Microsoft Graph mail permissions.</summary>
public sealed class MicrosoftOAuthProvider : OAuthProviderBase
{
    public const string Scopes = "offline_access openid email profile User.Read Mail.ReadWrite Mail.ReadWrite.Shared";

    /// <summary>Read-only testing mode: only what an organisation that grants Mail.Read allows.</summary>
    public const string ReadOnlyScopes = "offline_access openid email profile User.Read Mail.Read";

    private readonly OAuthClientOptions _client;

    public MicrosoftOAuthProvider(IHttpClientFactory http, IOptions<EmailIntakeOptions> options) : base(http) => _client = options.Value.OAuth.Microsoft;

    public override EmailSourceType Type => EmailSourceType.Microsoft365;

    public override string RouteName => "microsoft";

    public override bool IsConfigured => _client.IsConfigured;

    protected override OAuthClientOptions Client => _client;

    protected override string RequiredScope => _client.ReadOnly ? "Mail.Read" : "Mail.ReadWrite";

    private string RequestedScopes => _client.ReadOnly ? ReadOnlyScopes : Scopes;

    private string Authority => $"https://login.microsoftonline.com/{Uri.EscapeDataString(string.IsNullOrWhiteSpace(_client.Tenant) ? "organizations" : _client.Tenant!)}/oauth2/v2.0";

    protected override string TokenEndpoint => Authority + "/token";

    protected override IEnumerable<KeyValuePair<string, string>> RefreshExtras() => new[] { new KeyValuePair<string, string>("scope", RequestedScopes) };

    public override string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri) =>
        Authority + "/authorize?" + Query(new Dictionary<string, string>
        {
            ["client_id"] = _client.ClientId ?? string.Empty,
            ["response_type"] = "code",
            ["redirect_uri"] = redirectUri,
            ["response_mode"] = "query",
            ["scope"] = RequestedScopes,
            ["state"] = state,
            ["code_challenge"] = codeChallenge,
            ["code_challenge_method"] = "S256",
            ["prompt"] = "select_account"
        });

    public override async Task<string> GetAccountAsync(string accessToken, CancellationToken cancellationToken = default)
    {
        var me = await GetJsonAsync("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", accessToken, cancellationToken);
        var mail = me.TryGetProperty("mail", out var m) && m.ValueKind == JsonValueKind.String ? m.GetString() : null;
        var upn = me.TryGetProperty("userPrincipalName", out var u) ? u.GetString() : null;
        return (string.IsNullOrWhiteSpace(mail) ? upn : mail) ?? throw new OAuthSignInException("The Microsoft account has no email address.");
    }
}

/// <summary>Google OAuth 2.0 with the restricted gmail.modify scope (needs app verification for external users).</summary>
public sealed class GoogleOAuthProvider : OAuthProviderBase
{
    public const string GmailModifyScope = "https://www.googleapis.com/auth/gmail.modify";
    public const string Scopes = "openid email " + GmailModifyScope;

    private readonly OAuthClientOptions _client;

    public GoogleOAuthProvider(IHttpClientFactory http, IOptions<EmailIntakeOptions> options) : base(http) => _client = options.Value.OAuth.Google;

    public override EmailSourceType Type => EmailSourceType.Gmail;

    public override string RouteName => "google";

    public override bool IsConfigured => _client.IsConfigured;

    protected override OAuthClientOptions Client => _client;

    protected override string RequiredScope => "gmail.modify";

    protected override string TokenEndpoint => "https://oauth2.googleapis.com/token";

    public override string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri) =>
        "https://accounts.google.com/o/oauth2/v2/auth?" + Query(new Dictionary<string, string>
        {
            ["client_id"] = _client.ClientId ?? string.Empty,
            ["response_type"] = "code",
            ["redirect_uri"] = redirectUri,
            ["scope"] = Scopes,
            ["state"] = state,
            ["code_challenge"] = codeChallenge,
            ["code_challenge_method"] = "S256",
            // offline + consent: Google returns a refresh token only on a consented offline sign-in.
            ["access_type"] = "offline",
            ["prompt"] = "consent select_account",
            ["include_granted_scopes"] = "true"
        });

    public override async Task<string> GetAccountAsync(string accessToken, CancellationToken cancellationToken = default)
    {
        var profile = await GetJsonAsync("https://gmail.googleapis.com/gmail/v1/users/me/profile", accessToken, cancellationToken);
        return profile.TryGetProperty("emailAddress", out var e) && !string.IsNullOrWhiteSpace(e.GetString())
            ? e.GetString()!
            : throw new OAuthSignInException("The Google account has no Gmail mailbox.");
    }

    public override async Task RevokeAsync(string refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken)) return;
        using var response = await CreateClient().PostAsync("https://oauth2.googleapis.com/revoke",
            new FormUrlEncodedContent(new Dictionary<string, string> { ["token"] = refreshToken }), cancellationToken);
    }
}
~~~~

---

When every file above is done, continue with Part 7.
