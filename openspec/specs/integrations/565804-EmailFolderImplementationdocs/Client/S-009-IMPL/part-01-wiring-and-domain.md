# Email and folder intake implementation guide, server (bold-idp-server) — Part 1 of 10: Wiring edits and domain model

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 1 changes six existing files so the new services are registered, then creates the domain model for email sources and watched folders. The edits reference classes created in later parts, so the solution will not build until all parts are done. That is expected: do not build between parts.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Api/Program.cs` | EDIT | - |
| 2 | `src/BoldIdp.Application/Application.cs` | EDIT | - |
| 3 | `src/BoldIdp.Infrastructure/Infrastructure.cs` | EDIT | - |
| 4 | `src/BoldIdp.Api/Authentication/PlaceholderAuthenticationHandler.cs` | EDIT | - |
| 5 | `src/BoldIdp.Api/appsettings.json` | EDIT | - |
| 6 | `src/BoldIdp.Api/appsettings.Development.json` | EDIT | - |
| 7 | `src/BoldIdp.Domain/EmailIntake/EmailIntakeRules.cs` | CREATE | 158 |
| 8 | `src/BoldIdp.Domain/EmailIntake/EmailSource.cs` | CREATE | 255 |
| 9 | `src/BoldIdp.Domain/FolderIntake/FolderSource.cs` | CREATE | 295 |

---

### 1. EDIT `src/BoldIdp.Api/Program.cs`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~csharp
builder.Services.AddAuthorization(options => { options.AddReviewPolicies(); options.AddSchemaPolicies(); });
~~~~

Replace it with:

~~~~csharp
builder.Services.AddAuthorization(options => { options.AddReviewPolicies(); options.AddSchemaPolicies(); BoldIdp.Application.EmailIntake.EmailIntakePermissions.AddEmailIntakePolicies(options); });
~~~~

### 2. EDIT `src/BoldIdp.Application/Application.cs`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~csharp
        services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
~~~~

Insert these lines directly AFTER it (keep the found line):

~~~~csharp
        BoldIdp.Application.EmailIntake.EmailIntakeApplicationRegistration.AddEmailIntakeApplication(services);
~~~~

### 3. EDIT `src/BoldIdp.Infrastructure/Infrastructure.cs`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~csharp
        services.AddSingleton<Bold.IDP.Application.Abstractions.Queue.IBackgroundJobQueue>(sp => sp.GetRequiredService<Bold.IDP.Infrastructure.Queues.InMemory.InMemoryBackgroundJobQueue>());
~~~~

Insert these lines directly AFTER it (keep the found line):

~~~~csharp
        BoldIdp.Infrastructure.EmailIntake.EmailIntakeInfrastructureRegistration.AddEmailIntakeInfrastructure(services, configuration);
~~~~

### 4. EDIT `src/BoldIdp.Api/Authentication/PlaceholderAuthenticationHandler.cs`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~csharp
        var identity = new ClaimsIdentity(claims, Scheme.Name);
~~~~

Insert these lines directly BEFORE it (keep the found line):

~~~~csharp
        // S-009C: integrations permissions follow the same narrowing rule as schema permissions.
        foreach (var permission in BoldIdp.Application.EmailIntake.EmailIntakePermissions.All)
        {
            if (string.IsNullOrWhiteSpace(requestedPermissions) || requestedPermissions.Split(',', StringSplitOptions.TrimEntries).Contains(permission))
            {
                claims.Add(new Claim(BoldIdp.Application.EmailIntake.EmailIntakePermissions.ClaimType, permission));
            }
        }

~~~~

### 5. EDIT `src/BoldIdp.Api/appsettings.json`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~json
  "Processing": {
~~~~

Insert these lines directly BEFORE it (keep the found line):

~~~~json
  "EmailIntake": {
    "Enabled": true,
    "TickSeconds": 30,
    "AllowSimulatedMail": false,
    "ConnectorMode": "Fake",
    "Storage": {
      "Mode": "",
      "Path": ""
    },
    "OAuth": {
      "RedirectBaseUrl": "",
      "Microsoft": {
        "ClientId": "",
        "Tenant": "organizations",
        "ReadOnly": false
      },
      "Google": {
        "ClientId": ""
      }
    }
  },
  "FolderIntake": {
    "AllowedRoots": [],
    "MaxFileSizeMb": 100,
    "MaxFilesPerScan": 200,
    "TickSeconds": 30
  },
~~~~

### 6. EDIT `src/BoldIdp.Api/appsettings.Development.json`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it.

**Step 1.** Find this exact text:

~~~~json
  "Audit": {
~~~~

Insert these lines directly BEFORE it (keep the found line):

~~~~json
  "EmailIntake": {
    "AllowSimulatedMail": true
  },
~~~~

### 7. CREATE `src/BoldIdp.Domain/EmailIntake/EmailIntakeRules.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **158 lines**.

~~~~csharp
namespace BoldIdp.Domain.EmailIntake;

/// <summary>Mailbox provider of an email source (S-009C §1).</summary>
public enum EmailSourceType
{
    Microsoft365 = 0,
    Gmail = 1
}

/// <summary>What happens to an email after all its attachments are imported (S-009C §3). Nothing is deleted permanently.</summary>
public enum AfterImportAction
{
    MarkReadAndMove = 0,
    MarkRead = 1,
    Move = 2,
    MoveToDeletedItems = 3,
    MarkReadAndArchive = 4,
    Archive = 5,
    MoveToTrash = 6,

    /// <summary>Microsoft 365 read-only testing mode (Mail.Read only): the email is not changed; Bold IDP remembers it was imported.</summary>
    LeaveInMailbox = 7
}

public enum EmailSourceStatus
{
    Active = 0,
    Paused = 1,
    NeedsAttention = 2
}

public enum EmailActivityResult
{
    Imported = 0,
    Skipped = 1,
    Failed = 2
}

/// <summary>One field-level validation failure. <see cref="Field"/> uses the API (camelCase) name.</summary>
public sealed record EmailSourceValidationError(string Field, string Message);

public sealed class EmailSourceValidationException : Exception
{
    public EmailSourceValidationException(IReadOnlyList<EmailSourceValidationError> errors)
        : base("The email source is not valid.")
    {
        Errors = errors;
    }

    public IReadOnlyList<EmailSourceValidationError> Errors { get; }
}

/// <summary>Single source of the S-009C rules shared by the aggregate, the services and the tests.</summary>
public static class EmailIntakeRules
{
    public const int MaxNameLength = 100;
    public const int SmallImageBytes = 10 * 1024;

    public static IReadOnlyList<int> AllowedRetryCounts { get; } = new[] { 1, 3, 5 };

    public static IReadOnlyList<int> AllowedPollIntervalsMinutes { get; } = new[] { 5, 15, 60 };

    public static IReadOnlyList<string> SupportedExtensions { get; } = new[] { ".pdf", ".jpg", ".jpeg", ".png" };

    private static readonly AfterImportAction[] Microsoft365Unread = { AfterImportAction.MarkReadAndMove, AfterImportAction.MarkRead, AfterImportAction.Move, AfterImportAction.MoveToDeletedItems };
    private static readonly AfterImportAction[] Microsoft365All = { AfterImportAction.Move, AfterImportAction.MoveToDeletedItems };
    private static readonly AfterImportAction[] GmailUnread = { AfterImportAction.MarkReadAndArchive, AfterImportAction.MarkRead, AfterImportAction.Archive, AfterImportAction.MoveToTrash };
    private static readonly AfterImportAction[] GmailAll = { AfterImportAction.Archive, AfterImportAction.MoveToTrash };

    /// <summary>After-import actions valid for the type and unread setting, default first (S-009C §3).</summary>
    public static IReadOnlyList<AfterImportAction> AllowedActions(EmailSourceType type, bool onlyUnread) => type switch
    {
        EmailSourceType.Microsoft365 => onlyUnread ? Microsoft365Unread : Microsoft365All,
        EmailSourceType.Gmail => onlyUnread ? GmailUnread : GmailAll,
        _ => Array.Empty<AfterImportAction>()
    };

    /// <summary>
    /// True when the action may be saved. <see cref="AfterImportAction.LeaveInMailbox"/> is accepted for Microsoft 365 only;
    /// the application allows it only when read-only access is configured.
    /// </summary>
    public static bool IsAllowedAction(EmailSourceType type, bool onlyUnread, AfterImportAction action) =>
        action == AfterImportAction.LeaveInMailbox ? type == EmailSourceType.Microsoft365 : AllowedActions(type, onlyUnread).Contains(action);

    /// <summary>True when the action moves the email to <c>ImportedFolder</c>.</summary>
    public static bool RequiresImportedFolder(AfterImportAction action) =>
        action is AfterImportAction.MarkReadAndMove or AfterImportAction.Move;

    public static string DefaultFailedFolder(EmailSourceType type) => type == EmailSourceType.Gmail ? "Bold IDP - Failed" : "Failed";

    public static bool IsSupportedAttachment(string fileName, string? contentType)
    {
        var extension = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        if (SupportedExtensions.Contains(extension))
        {
            return true;
        }

        var type = (contentType ?? string.Empty).ToLowerInvariant();
        return type is "application/pdf" or "image/jpeg" or "image/jpg" or "image/png";
    }

    public static bool IsImage(string fileName, string? contentType)
    {
        var extension = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        return extension is ".jpg" or ".jpeg" or ".png" || (contentType ?? string.Empty).StartsWith("image/", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Sender allow-list match (S-009C §4.5). Empty list accepts everyone.</summary>
    public static bool SenderAllowed(string? from, IReadOnlyCollection<string> allowedSenders)
    {
        if (allowedSenders.Count == 0)
        {
            return true;
        }

        var address = (from ?? string.Empty).Trim();
        if (address.Length == 0)
        {
            return false;
        }

        foreach (var raw in allowedSenders)
        {
            var pattern = raw.Trim();
            if (pattern.Length == 0)
            {
                continue;
            }

            if (pattern.StartsWith("*@", StringComparison.Ordinal) || pattern.StartsWith('@'))
            {
                var domain = pattern[(pattern.IndexOf('@') + 1)..];
                if (address.EndsWith("@" + domain, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
            else if (string.Equals(address, pattern, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>Case-insensitive substring match (S-009C §4.6). Empty filter accepts everything.</summary>
    public static bool SubjectAllowed(string? subject, string? subjectContains) =>
        string.IsNullOrWhiteSpace(subjectContains) || (subject ?? string.Empty).Contains(subjectContains.Trim(), StringComparison.OrdinalIgnoreCase);

    /// <summary>Splits a comma separated sender list, dropping blanks and duplicates.</summary>
    public static IReadOnlyList<string> ParseSenders(IEnumerable<string>? senders) =>
        (senders ?? Array.Empty<string>())
            .SelectMany(s => (s ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
}
~~~~

### 8. CREATE `src/BoldIdp.Domain/EmailIntake/EmailSource.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **255 lines**.

~~~~csharp
using System.Text.RegularExpressions;

namespace BoldIdp.Domain.EmailIntake;

/// <summary>Values a caller can set on an email source. Credentials are never part of it (S-009C §2, §6).</summary>
public sealed record EmailSourceSettings(
    string Name,
    EmailSourceType Type,
    string Account,
    string? MailboxAddress,
    string Folder,
    IReadOnlyList<string> AllowedSenders,
    string? SubjectContains,
    bool OnlyUnread,
    bool IgnoreInlineImages,
    AfterImportAction AfterImport,
    string? ImportedFolder,
    string FailedFolder,
    int MaxRetries,
    int PollIntervalMinutes,
    bool Enabled,
    Guid? ConnectionId = null);

/// <summary>Stored form of an email source (file store). Holds no credentials; tokens live with the mailbox connection.</summary>
public sealed record EmailSourceSnapshot(
    Guid Id,
    Guid TenantId,
    EmailSourceSettings Settings,
    string? ConnectionError,
    DateTimeOffset? LastCheckedOn,
    DateTimeOffset CreatedOn,
    DateTimeOffset UpdatedOn);

/// <summary>A mailbox Bold IDP watches for document attachments (S-009C). Tenant scoped.</summary>
public sealed class EmailSource
{
    private static readonly Regex EmailPattern = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));

    private EmailSource(Guid id, Guid tenantId, EmailSourceSettings settings, DateTimeOffset now)
    {
        Id = id;
        TenantId = tenantId;
        CreatedOn = now;
        Apply(settings, now);
    }

    public Guid Id { get; }

    public Guid TenantId { get; }

    public string Name { get; private set; } = string.Empty;

    public EmailSourceType Type { get; private set; }

    public string Account { get; private set; } = string.Empty;

    /// <summary>Signed-in mailbox connection (Live mode). Null with the fake connector.</summary>
    public Guid? ConnectionId { get; private set; }

    public string? MailboxAddress { get; private set; }

    public string Folder { get; private set; } = "Inbox";

    public IReadOnlyList<string> AllowedSenders { get; private set; } = Array.Empty<string>();

    public string? SubjectContains { get; private set; }

    public bool OnlyUnread { get; private set; }

    public bool IgnoreInlineImages { get; private set; }

    public AfterImportAction AfterImport { get; private set; }

    public string? ImportedFolder { get; private set; }

    public string FailedFolder { get; private set; } = "Failed";

    public int MaxRetries { get; private set; }

    public int PollIntervalMinutes { get; private set; }

    public bool Enabled { get; private set; }

    public string? ConnectionError { get; private set; }

    public DateTimeOffset? LastCheckedOn { get; private set; }

    public DateTimeOffset CreatedOn { get; }

    public DateTimeOffset UpdatedOn { get; private set; }

    public EmailSourceStatus Status => !Enabled ? EmailSourceStatus.Paused : ConnectionError is not null ? EmailSourceStatus.NeedsAttention : EmailSourceStatus.Active;

    /// <summary>The mailbox the connector opens: the shared or user mailbox for Microsoft 365, the account itself for Gmail.</summary>
    public string MailboxToOpen => Type == EmailSourceType.Microsoft365 && !string.IsNullOrWhiteSpace(MailboxAddress) ? MailboxAddress! : Account;

    public static EmailSource Create(Guid tenantId, EmailSourceSettings settings, DateTimeOffset now)
    {
        Validate(settings);
        return new EmailSource(Guid.NewGuid(), tenantId, settings, now);
    }

    public void Update(EmailSourceSettings settings, DateTimeOffset now)
    {
        Validate(settings);
        var accountChanged = !string.Equals(Account, settings.Account.Trim(), StringComparison.OrdinalIgnoreCase) || Type != settings.Type || ConnectionId != settings.ConnectionId;
        Apply(settings, now);
        if (accountChanged)
        {
            ConnectionError = null;
        }
    }

    public void Pause(DateTimeOffset now)
    {
        Enabled = false;
        UpdatedOn = now;
    }

    public void Resume(DateTimeOffset now)
    {
        Enabled = true;
        UpdatedOn = now;
    }

    /// <summary>Sign in again: sets the account (and connection) and clears the connection error so polling restarts.</summary>
    public void Reconnect(string account, Guid? connectionId, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(account))
        {
            throw new EmailSourceValidationException(new[] { new EmailSourceValidationError("account", "Sign in first.") });
        }

        Account = account.Trim();
        ConnectionId = connectionId;
        ConnectionError = null;
        UpdatedOn = now;
    }

    public EmailSourceSnapshot ToSnapshot() => new(
        Id, TenantId,
        new EmailSourceSettings(Name, Type, Account, MailboxAddress, Folder, AllowedSenders, SubjectContains, OnlyUnread, IgnoreInlineImages,
            AfterImport, ImportedFolder, FailedFolder, MaxRetries, PollIntervalMinutes, Enabled, ConnectionId),
        ConnectionError, LastCheckedOn, CreatedOn, UpdatedOn);

    /// <summary>Rebuilds a stored source without re-validating, so a rule change never makes saved sources unreadable.</summary>
    public static EmailSource FromSnapshot(EmailSourceSnapshot snapshot)
    {
        var source = new EmailSource(snapshot.Id, snapshot.TenantId, snapshot.Settings, snapshot.CreatedOn)
        {
            ConnectionError = snapshot.ConnectionError,
            LastCheckedOn = snapshot.LastCheckedOn
        };
        source.UpdatedOn = snapshot.UpdatedOn;
        return source;
    }

    public void MarkNeedsAttention(string reason, DateTimeOffset now)
    {
        ConnectionError = string.IsNullOrWhiteSpace(reason) ? "The mailbox could not be reached." : reason;
        UpdatedOn = now;
    }

    public void RecordCheck(DateTimeOffset now) => LastCheckedOn = now;

    /// <summary>True when the source should be polled now (S-009C §4.1).</summary>
    public bool IsDue(DateTimeOffset now) =>
        Status == EmailSourceStatus.Active && (LastCheckedOn is null || LastCheckedOn.Value.AddMinutes(PollIntervalMinutes) <= now);

    public static void Validate(EmailSourceSettings s)
    {
        var errors = new List<EmailSourceValidationError>();
        void Add(string field, string message) => errors.Add(new EmailSourceValidationError(field, message));

        if (string.IsNullOrWhiteSpace(s.Name)) Add("name", "Enter a name.");
        else if (s.Name.Trim().Length > EmailIntakeRules.MaxNameLength) Add("name", $"Use {EmailIntakeRules.MaxNameLength} characters or fewer.");

        if (!Enum.IsDefined(s.Type)) Add("type", "Choose Microsoft 365 or Gmail.");
        if (string.IsNullOrWhiteSpace(s.Account)) Add("account", "Sign in first.");

        if (s.Type == EmailSourceType.Microsoft365 && (string.IsNullOrWhiteSpace(s.MailboxAddress) || !EmailPattern.IsMatch(s.MailboxAddress.Trim())))
        {
            Add("mailboxAddress", "Enter a valid mailbox address.");
        }

        if (string.IsNullOrWhiteSpace(s.Folder)) Add("folder", "Choose a folder or label to watch.");

        if (!EmailIntakeRules.IsAllowedAction(s.Type, s.OnlyUnread, s.AfterImport))
        {
            Add("afterImport", s.OnlyUnread
                ? "This action is not available for this mailbox type."
                : "Mark as read actions need \"Only unread messages\"; choose another action.");
        }

        var needsImported = EmailIntakeRules.RequiresImportedFolder(s.AfterImport);
        if (needsImported && string.IsNullOrWhiteSpace(s.ImportedFolder)) Add("importedFolder", "Enter the folder for imported emails.");

        if (string.IsNullOrWhiteSpace(s.FailedFolder))
        {
            Add("failedFolder", s.Type == EmailSourceType.Gmail ? "Enter the label for emails that fail." : "Enter the folder for emails that fail.");
        }
        else if (string.Equals(s.FailedFolder.Trim(), s.Folder?.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            Add("failedFolder", "Use a different folder from the one being watched.");
        }
        else if (needsImported && string.Equals(s.FailedFolder.Trim(), s.ImportedFolder?.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            Add("failedFolder", "Use different folders for imported and failed emails.");
        }

        if (!EmailIntakeRules.AllowedRetryCounts.Contains(s.MaxRetries)) Add("maxRetries", "Choose 1, 3 or 5 retries.");
        if (!EmailIntakeRules.AllowedPollIntervalsMinutes.Contains(s.PollIntervalMinutes)) Add("pollIntervalMinutes", "Choose 5, 15 or 60 minutes.");

        if (errors.Count > 0)
        {
            throw new EmailSourceValidationException(errors);
        }
    }

    private void Apply(EmailSourceSettings s, DateTimeOffset now)
    {
        Name = s.Name.Trim();
        Type = s.Type;
        Account = s.Account.Trim();
        ConnectionId = s.ConnectionId;
        MailboxAddress = s.Type == EmailSourceType.Microsoft365 ? s.MailboxAddress?.Trim() : null;
        Folder = s.Folder.Trim();
        AllowedSenders = EmailIntakeRules.ParseSenders(s.AllowedSenders);
        SubjectContains = string.IsNullOrWhiteSpace(s.SubjectContains) ? null : s.SubjectContains.Trim();
        OnlyUnread = s.OnlyUnread;
        IgnoreInlineImages = s.IgnoreInlineImages;
        AfterImport = s.AfterImport;
        ImportedFolder = EmailIntakeRules.RequiresImportedFolder(s.AfterImport) ? s.ImportedFolder?.Trim() : null;
        FailedFolder = s.FailedFolder.Trim();
        MaxRetries = s.MaxRetries;
        PollIntervalMinutes = s.PollIntervalMinutes;
        Enabled = s.Enabled;
        UpdatedOn = now;
    }
}

/// <summary>One entry of the Email activity log (S-009C §2).</summary>
public sealed record EmailActivity(
    Guid Id,
    Guid TenantId,
    Guid SourceId,
    string SourceName,
    DateTimeOffset ReceivedOn,
    string From,
    string Subject,
    int AttachmentCount,
    EmailActivityResult Result,
    string Detail,
    IReadOnlyList<Guid> DocumentIds,
    DateTimeOffset OccurredOn);
~~~~

### 9. CREATE `src/BoldIdp.Domain/FolderIntake/FolderSource.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **295 lines**.

~~~~csharp
using System.Text.RegularExpressions;

namespace BoldIdp.Domain.FolderIntake;

/// <summary>What happens to a file after it is imported (S-009D §3). Move is the default.</summary>
public enum FolderAfterImport
{
    Move = 0,
    Delete = 1
}

public enum FolderSourceStatus
{
    Active = 0,
    Paused = 1,
    NeedsAttention = 2
}

public sealed record FolderSourceValidationError(string Field, string Message);

public sealed class FolderSourceValidationException : Exception
{
    public FolderSourceValidationException(IReadOnlyList<FolderSourceValidationError> errors)
        : base("The watched folder is not valid.")
    {
        Errors = errors;
    }

    public IReadOnlyList<FolderSourceValidationError> Errors { get; }
}

/// <summary>Single source of the S-009D rules shared by the aggregate, the scanner and the tests.</summary>
public static class FolderIntakeRules
{
    public const int MaxNameLength = 100;
    public const int MaxPatternLength = 100;

    /// <summary>File types offered for watched folders (PDF, JPG, PNG), keyed by type name.</summary>
    public static IReadOnlyDictionary<string, string[]> Extensions { get; } = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
    {
        ["PDF"] = new[] { ".pdf" },
        ["JPG"] = new[] { ".jpg", ".jpeg" },
        ["PNG"] = new[] { ".png" }
    };

    public static IReadOnlyList<string> FileTypes { get; } = new[] { "PDF", "JPG", "PNG" };

    public static IReadOnlyList<int> SettleSeconds { get; } = new[] { 10, 30, 60, 120 };

    public static IReadOnlyList<int> PollIntervalsMinutes { get; } = new[] { 1, 5, 15, 60 };

    public static IReadOnlyList<int> RetryCounts { get; } = new[] { 1, 3, 5 };

    private static readonly char[] InvalidNameChars = { '\\', '/', ':', '*', '?', '"', '<', '>', '|' };

    /// <summary>The type name (PDF, JPG, PNG) of a file, or null when it is not one of them.</summary>
    public static string? TypeOf(string fileName)
    {
        var extension = Path.GetExtension(fileName ?? string.Empty);
        return Extensions.FirstOrDefault(e => e.Value.Contains(extension, StringComparer.OrdinalIgnoreCase)).Key;
    }

    /// <summary>Office lock files, partial downloads and temp files are never imported or logged.</summary>
    public static bool IsTemporary(string fileName)
    {
        var name = fileName ?? string.Empty;
        var extension = Path.GetExtension(name).ToLowerInvariant();
        return name.StartsWith("~$", StringComparison.Ordinal) || name.StartsWith('.') || extension is ".tmp" or ".part" or ".crdownload" or ".partial";
    }

    /// <summary>Case-insensitive match with * (any text) and ? (one character). Empty pattern matches everything.</summary>
    public static bool MatchesPattern(string fileName, string? pattern)
    {
        if (string.IsNullOrWhiteSpace(pattern))
        {
            return true;
        }

        var regex = "^" + Regex.Escape(pattern.Trim()).Replace("\\*", ".*").Replace("\\?", ".") + "$";
        return Regex.IsMatch(fileName ?? string.Empty, regex, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
    }

    /// <summary>A single folder name: no path separators or wildcards, not "." or "..".</summary>
    public static bool IsSingleFolderName(string? name)
    {
        var value = (name ?? string.Empty).Trim();
        return value.Length is > 0 and <= 100 && value != "." && value != ".." && value.IndexOfAny(InvalidNameChars) < 0;
    }

    /// <summary>Shape checks that need no configuration: absolute, local (not UNC), no ".." segment.</summary>
    public static string? PathShapeError(string? path)
    {
        var value = (path ?? string.Empty).Trim();
        if (value.Length == 0) return "Choose the folder to watch.";
        if (value.StartsWith(@"\\", StringComparison.Ordinal) || value.StartsWith("//", StringComparison.Ordinal)) return "Network shares are not supported yet. Use a folder on the Bold IDP server.";
        if (!Path.IsPathFullyQualified(value)) return "Enter a full folder path, for example D:\\BoldIdpIntake\\Invoices.";
        if (value.Split('\\', '/').Any(s => s == "..")) return "The path cannot contain \"..\".";
        return null;
    }
}

/// <summary>Values a caller can set on a watched folder.</summary>
public sealed record FolderSourceSettings(
    string Name,
    string Path,
    bool IncludeSubfolders,
    IReadOnlyList<string> FileTypes,
    string? NamePattern,
    int SettleSeconds,
    FolderAfterImport AfterImport,
    string? ProcessedFolder,
    string FailedFolder,
    int MaxRetries,
    int PollIntervalMinutes,
    bool Enabled);

/// <summary>Stored form of a watched folder (file store).</summary>
public sealed record FolderSourceSnapshot(
    Guid Id,
    Guid TenantId,
    FolderSourceSettings Settings,
    string? ConnectionError,
    DateTimeOffset? LastCheckedOn,
    DateTimeOffset CreatedOn,
    DateTimeOffset UpdatedOn);

/// <summary>A local folder Bold IDP watches for documents (S-009D). Tenant scoped.</summary>
public sealed class FolderSource
{
    private FolderSource(Guid id, Guid tenantId, FolderSourceSettings settings, DateTimeOffset now)
    {
        Id = id;
        TenantId = tenantId;
        CreatedOn = now;
        Apply(settings, now);
    }

    public Guid Id { get; }

    public Guid TenantId { get; }

    public string Name { get; private set; } = string.Empty;

    public string Path { get; private set; } = string.Empty;

    public bool IncludeSubfolders { get; private set; }

    public IReadOnlyList<string> FileTypes { get; private set; } = Array.Empty<string>();

    public string? NamePattern { get; private set; }

    public int SettleSeconds { get; private set; }

    public FolderAfterImport AfterImport { get; private set; }

    public string? ProcessedFolder { get; private set; }

    public string FailedFolder { get; private set; } = "Failed";

    public int MaxRetries { get; private set; }

    public int PollIntervalMinutes { get; private set; }

    public bool Enabled { get; private set; }

    public string? ConnectionError { get; private set; }

    public DateTimeOffset? LastCheckedOn { get; private set; }

    public DateTimeOffset CreatedOn { get; }

    public DateTimeOffset UpdatedOn { get; private set; }

    public FolderSourceStatus Status => !Enabled ? FolderSourceStatus.Paused : ConnectionError is not null ? FolderSourceStatus.NeedsAttention : FolderSourceStatus.Active;

    public static FolderSource Create(Guid tenantId, FolderSourceSettings settings, DateTimeOffset now)
    {
        Validate(settings);
        return new FolderSource(Guid.NewGuid(), tenantId, settings, now);
    }

    public void Update(FolderSourceSettings settings, DateTimeOffset now)
    {
        Validate(settings);
        var pathChanged = !string.Equals(Path, settings.Path.Trim(), StringComparison.OrdinalIgnoreCase);
        Apply(settings, now);
        if (pathChanged)
        {
            ConnectionError = null;
        }
    }

    public void Pause(DateTimeOffset now)
    {
        Enabled = false;
        UpdatedOn = now;
    }

    public void Resume(DateTimeOffset now)
    {
        Enabled = true;
        UpdatedOn = now;
    }

    /// <summary>Check again: clears the error and makes the folder due immediately.</summary>
    public void CheckAgain(DateTimeOffset now)
    {
        ConnectionError = null;
        LastCheckedOn = null;
        UpdatedOn = now;
    }

    public void MarkNeedsAttention(string reason, DateTimeOffset now)
    {
        ConnectionError = string.IsNullOrWhiteSpace(reason) ? "The folder could not be read." : reason;
        UpdatedOn = now;
    }

    public void RecordCheck(DateTimeOffset now) => LastCheckedOn = now;

    public bool IsDue(DateTimeOffset now) =>
        Status == FolderSourceStatus.Active && (LastCheckedOn is null || LastCheckedOn.Value.AddMinutes(PollIntervalMinutes) <= now);

    public FolderSourceSnapshot ToSnapshot() => new(
        Id, TenantId,
        new FolderSourceSettings(Name, Path, IncludeSubfolders, FileTypes, NamePattern, SettleSeconds, AfterImport, ProcessedFolder, FailedFolder, MaxRetries, PollIntervalMinutes, Enabled),
        ConnectionError, LastCheckedOn, CreatedOn, UpdatedOn);

    /// <summary>Rebuilds a stored folder without re-validating, so a rule change never makes saved folders unreadable.</summary>
    public static FolderSource FromSnapshot(FolderSourceSnapshot snapshot)
    {
        var source = new FolderSource(snapshot.Id, snapshot.TenantId, snapshot.Settings, snapshot.CreatedOn)
        {
            ConnectionError = snapshot.ConnectionError,
            LastCheckedOn = snapshot.LastCheckedOn
        };
        source.UpdatedOn = snapshot.UpdatedOn;
        return source;
    }

    /// <summary>Rules that need no configuration. The allowed-root check is done by the application (it needs settings).</summary>
    public static void Validate(FolderSourceSettings s)
    {
        var errors = new List<FolderSourceValidationError>();
        void Add(string field, string message) => errors.Add(new FolderSourceValidationError(field, message));

        if (string.IsNullOrWhiteSpace(s.Name)) Add("name", "Enter a name.");
        else if (s.Name.Trim().Length > FolderIntakeRules.MaxNameLength) Add("name", $"Use {FolderIntakeRules.MaxNameLength} characters or fewer.");

        if (FolderIntakeRules.PathShapeError(s.Path) is { } pathError) Add("path", pathError);

        var types = (s.FileTypes ?? Array.Empty<string>()).Where(t => !string.IsNullOrWhiteSpace(t)).ToArray();
        if (types.Length == 0) Add("fileTypes", "Choose at least one file type.");
        else if (types.Any(t => !FolderIntakeRules.FileTypes.Contains(t.Trim(), StringComparer.OrdinalIgnoreCase))) Add("fileTypes", "Only PDF, JPG and PNG are supported.");

        if (!string.IsNullOrWhiteSpace(s.NamePattern) && (s.NamePattern.Trim().Length > FolderIntakeRules.MaxPatternLength || s.NamePattern.IndexOfAny(new[] { '\\', '/' }) >= 0))
        {
            Add("namePattern", "Use a file name pattern such as INV_*.pdf (no folders).");
        }

        if (!FolderIntakeRules.SettleSeconds.Contains(s.SettleSeconds)) Add("settleSeconds", "Choose 10, 30, 60 or 120 seconds.");
        if (!Enum.IsDefined(s.AfterImport)) Add("afterImport", "Choose Move or Delete.");

        var move = s.AfterImport == FolderAfterImport.Move;
        if (move && !FolderIntakeRules.IsSingleFolderName(s.ProcessedFolder)) Add("processedFolder", "Enter a folder name (no slashes).");
        if (!FolderIntakeRules.IsSingleFolderName(s.FailedFolder)) Add("failedFolder", "Enter a folder name (no slashes).");
        else if (move && string.Equals(s.FailedFolder.Trim(), s.ProcessedFolder?.Trim(), StringComparison.OrdinalIgnoreCase)) Add("failedFolder", "Use different folders for processed and failed files.");

        if (!FolderIntakeRules.RetryCounts.Contains(s.MaxRetries)) Add("maxRetries", "Choose 1, 3 or 5 retries.");
        if (!FolderIntakeRules.PollIntervalsMinutes.Contains(s.PollIntervalMinutes)) Add("pollIntervalMinutes", "Choose 1, 5, 15 or 60 minutes.");

        if (errors.Count > 0)
        {
            throw new FolderSourceValidationException(errors);
        }
    }

    private void Apply(FolderSourceSettings s, DateTimeOffset now)
    {
        Name = s.Name.Trim();
        Path = s.Path.Trim().TrimEnd('\\', '/');
        if (Path.Length == 2 && Path[1] == ':') Path += "\\";
        IncludeSubfolders = s.IncludeSubfolders;
        FileTypes = FolderIntakeRules.FileTypes.Where(t => (s.FileTypes ?? Array.Empty<string>()).Contains(t, StringComparer.OrdinalIgnoreCase)).ToArray();
        NamePattern = string.IsNullOrWhiteSpace(s.NamePattern) ? null : s.NamePattern.Trim();
        SettleSeconds = s.SettleSeconds;
        AfterImport = s.AfterImport;
        ProcessedFolder = s.AfterImport == FolderAfterImport.Move ? s.ProcessedFolder?.Trim() : null;
        FailedFolder = s.FailedFolder.Trim();
        MaxRetries = s.MaxRetries;
        PollIntervalMinutes = s.PollIntervalMinutes;
        Enabled = s.Enabled;
        UpdatedOn = now;
    }
}
~~~~

---

When every file above is done, continue with Part 2.
