# Email and folder intake implementation guide, server (bold-idp-server) — Part 4 of 10: Watched folder application layer

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Options, path policy, DTOs, the folder service, the scan processor, scheduler, hosted service and registration.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/BoldIdp.Application/FolderIntake/FolderIntakeAbstractions.cs` | CREATE | 161 |
| 2 | `src/BoldIdp.Application/FolderIntake/FolderSourceContracts.cs` | CREATE | 68 |
| 3 | `src/BoldIdp.Application/FolderIntake/FolderSourceService.cs` | CREATE | 288 |
| 4 | `src/BoldIdp.Application/FolderIntake/FolderIntakeProcessor.cs` | CREATE | 342 |
| 5 | `src/BoldIdp.Application/FolderIntake/FolderIntakeRegistration.cs` | CREATE | 47 |

---

### 1. CREATE `src/BoldIdp.Application/FolderIntake/FolderIntakeAbstractions.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **161 lines**.

~~~~csharp
using BoldIdp.Domain.FolderIntake;

namespace BoldIdp.Application.FolderIntake;

/// <summary>Configuration section "FolderIntake" (S-009D §2). No allowed roots means the feature is off.</summary>
public sealed class FolderIntakeOptions
{
    public const string SectionName = "FolderIntake";

    /// <summary>Only folders inside these full local paths can be watched or browsed.</summary>
    public string[] AllowedRoots { get; set; } = Array.Empty<string>();

    public int MaxFileSizeMb { get; set; } = 100;

    public int MaxFilesPerScan { get; set; } = 200;

    /// <summary>How often the scheduler looks for due folders.</summary>
    public int TickSeconds { get; set; } = 30;

    public bool IsEnabled => AllowedRoots.Any(r => !string.IsNullOrWhiteSpace(r));
}

/// <summary>A file seen by a scan. <see cref="LastWriteUtc"/> drives the "unchanged for" check.</summary>
public sealed record FolderFileInfo(string FullPath, string Name, long Length, DateTimeOffset LastWriteUtc, bool IsHiddenOrSystem);

/// <summary>Disk access used by watched folders, behind an interface so scans can be tested.</summary>
public interface IFolderFileSystem
{
    bool DirectoryExists(string path);

    /// <summary>True when the path, or the folder itself, is a junction or symbolic link.</summary>
    bool IsReparsePoint(string path);

    /// <summary>Files of a folder (and its subfolders when <paramref name="recursive"/>), skipping the excluded folders and linked folders.</summary>
    IReadOnlyList<FolderFileInfo> ListFiles(string folder, bool recursive, IReadOnlyCollection<string> excludedFolders);

    /// <summary>Names of the direct subfolders, skipping hidden, system and linked folders.</summary>
    IReadOnlyList<string> ListDirectories(string folder);

    /// <summary>Reads the whole file with exclusive access; null when another program still has it open.</summary>
    Task<byte[]?> TryReadExclusiveAsync(string path, CancellationToken cancellationToken = default);

    void EnsureDirectory(string path);

    /// <summary>Moves a file into a folder, adding " (2)", " (3)" … when the name is taken. Returns the new path.</summary>
    string MoveToFolder(string file, string folder);

    void Delete(string file);

    /// <summary>Creates and removes a probe file to prove the server account can write here.</summary>
    bool CanWrite(string folder);
}

public interface IFolderSourceRepository
{
    Task SaveAsync(FolderSource source, CancellationToken cancellationToken = default);

    Task<FolderSource?> GetAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FolderSource>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FolderSource>> ListAllAsync(CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(Guid tenantId, Guid sourceId, CancellationToken cancellationToken = default);
}

/// <summary>Sends one file through the normal upload pipeline with SourceSystem "Folder".</summary>
public interface IFolderDocumentIngestor
{
    Task<Guid> IngestAsync(Guid tenantId, string fileName, byte[] content, CancellationToken cancellationToken = default);
}

public sealed class FolderSourceNotFoundException : Exception
{
    public FolderSourceNotFoundException(Guid id) : base($"Watched folder '{id}' was not found.") { }
}

/// <summary>
/// Keeps watched folders inside the configured allowed roots (S-009D §6): full local path, no "..", on a folder boundary
/// below a root, and no junction or symbolic link on the way down from the root.
/// </summary>
public sealed class FolderPathPolicy
{
    private readonly IFolderFileSystem _files;
    private readonly string[] _roots;

    public FolderPathPolicy(IFolderFileSystem files, IEnumerable<string> roots)
    {
        _files = files;
        _roots = roots.Where(r => !string.IsNullOrWhiteSpace(r)).Select(Normalize).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
    }

    public IReadOnlyList<string> Roots => _roots;

    /// <summary>Returns the normalised path, or the reason it is not allowed.</summary>
    public (string? Path, string? Error) Resolve(string? path)
    {
        if (_roots.Length == 0)
        {
            return (null, "Watched folders are not configured on the server. Ask your administrator to set FolderIntake:AllowedRoots.");
        }

        if (FolderIntakeRules.PathShapeError(path) is { } shape)
        {
            return (null, shape);
        }

        string full;
        try
        {
            full = Normalize(path!);
        }
        catch (Exception ex) when (ex is ArgumentException or NotSupportedException or PathTooLongException)
        {
            return (null, "The folder path is not valid.");
        }

        var root = _roots.FirstOrDefault(r => IsSameOrBelow(full, r));
        if (root is null)
        {
            return (null, "This folder is outside the allowed folders.");
        }

        // Walk from the root down to the folder: no linked folder may redirect the path elsewhere.
        var current = root;
        var relative = System.IO.Path.GetRelativePath(root, full);
        if (relative != ".")
        {
            foreach (var segment in relative.Split(System.IO.Path.DirectorySeparatorChar, System.IO.Path.AltDirectorySeparatorChar))
            {
                current = System.IO.Path.Combine(current, segment);
                if (_files.DirectoryExists(current) && _files.IsReparsePoint(current))
                {
                    return (null, "Linked folders (junctions or symbolic links) cannot be watched.");
                }
            }
        }

        return (full, null);
    }

    public bool IsAllowed(string? path) => Resolve(path).Error is null;

    private static string Normalize(string path)
    {
        var full = System.IO.Path.GetFullPath(path.Trim());
        var root = System.IO.Path.GetPathRoot(full);
        return string.Equals(full, root, StringComparison.OrdinalIgnoreCase) ? full : full.TrimEnd(System.IO.Path.DirectorySeparatorChar, System.IO.Path.AltDirectorySeparatorChar);
    }

    private static bool IsSameOrBelow(string path, string root)
    {
        if (string.Equals(path, root, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var prefix = root.EndsWith(System.IO.Path.DirectorySeparatorChar) ? root : root + System.IO.Path.DirectorySeparatorChar;
        return path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
    }
}
~~~~

### 2. CREATE `src/BoldIdp.Application/FolderIntake/FolderSourceContracts.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **68 lines**.

~~~~csharp
using BoldIdp.Domain.FolderIntake;

namespace BoldIdp.Application.FolderIntake;

/// <summary>Create/update body for a watched folder (S-009D §5).</summary>
public sealed record FolderSourceRequest
{
    public string Name { get; init; } = string.Empty;

    public string Path { get; init; } = string.Empty;

    public bool IncludeSubfolders { get; init; }

    public IReadOnlyList<string>? FileTypes { get; init; }

    public string? NamePattern { get; init; }

    public int SettleSeconds { get; init; } = 30;

    public string AfterImport { get; init; } = nameof(FolderAfterImport.Move);

    public string? ProcessedFolder { get; init; } = "Processed";

    public string FailedFolder { get; init; } = "Failed";

    public int MaxRetries { get; init; } = 3;

    public int PollIntervalMinutes { get; init; } = 5;

    public bool Enabled { get; init; } = true;
}

public sealed record FolderSourceDto(
    Guid Id,
    string Name,
    string Path,
    bool IncludeSubfolders,
    IReadOnlyList<string> FileTypes,
    string? NamePattern,
    int SettleSeconds,
    string AfterImport,
    string? ProcessedFolder,
    string FailedFolder,
    int MaxRetries,
    int PollIntervalMinutes,
    bool Enabled,
    string Status,
    string? ConnectionError,
    DateTimeOffset? LastCheckedOn,
    int ImportedToday,
    DateTimeOffset CreatedOn,
    DateTimeOffset UpdatedOn)
{
    public static FolderSourceDto From(FolderSource s, int importedToday) => new(
        s.Id, s.Name, s.Path, s.IncludeSubfolders, s.FileTypes, s.NamePattern, s.SettleSeconds, s.AfterImport.ToString(), s.ProcessedFolder,
        s.FailedFolder, s.MaxRetries, s.PollIntervalMinutes, s.Enabled, s.Status.ToString(), s.ConnectionError, s.LastCheckedOn, importedToday,
        s.CreatedOn, s.UpdatedOn);
}

public sealed record FolderCheckDto(string Name, bool Passed, string? Detail);

public sealed record FolderTestResultDto(bool Succeeded, IReadOnlyList<FolderCheckDto> Checks);

/// <summary>What the client needs to draw the dialog.</summary>
public sealed record FolderIntakeSettingsDto(bool Enabled, IReadOnlyList<string> AllowedRoots, IReadOnlyList<string> FileTypes, int MaxFileSizeMb);

/// <summary>Subfolders of <see cref="Path"/>; with no path, the allowed roots. <see cref="Parent"/> is null at a root.</summary>
public sealed record FolderBrowseDto(string? Path, string? Parent, IReadOnlyList<string> Folders);
~~~~

### 3. CREATE `src/BoldIdp.Application/FolderIntake/FolderSourceService.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **288 lines**.

~~~~csharp
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Domain.FolderIntake;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BoldIdp.Application.FolderIntake;

/// <summary>Commands and queries for watched folders (S-009D §5). Tenant comes from <see cref="ITenantProvider"/> (ST-001).</summary>
public sealed class FolderSourceService
{
    private const int TodayActivityScan = 1000;

    private readonly IFolderSourceRepository _sources;
    private readonly IEmailActivityRepository _activity;
    private readonly IFolderFileSystem _files;
    private readonly ITenantProvider _tenant;
    private readonly FolderIntakeOptions _options;
    private readonly TimeProvider _clock;
    private readonly ILogger<FolderSourceService> _logger;

    public FolderSourceService(
        IFolderSourceRepository sources,
        IEmailActivityRepository activity,
        IFolderFileSystem files,
        ITenantProvider tenant,
        IOptions<FolderIntakeOptions> options,
        TimeProvider clock,
        ILogger<FolderSourceService> logger)
    {
        _sources = sources;
        _activity = activity;
        _files = files;
        _tenant = tenant;
        _options = options.Value;
        _clock = clock;
        _logger = logger;
    }

    private Guid TenantId => _tenant.GetTenantId();

    private FolderPathPolicy Policy => new(_files, _options.AllowedRoots);

    public FolderIntakeSettingsDto GetSettings() =>
        new(_options.IsEnabled, Policy.Roots, FolderIntakeRules.FileTypes, _options.MaxFileSizeMb);

    public async Task<IReadOnlyList<FolderSourceDto>> ListAsync(CancellationToken cancellationToken = default)
    {
        var sources = (await _sources.ListAsync(TenantId, cancellationToken)).OrderBy(s => s.CreatedOn).ToArray();
        var result = new List<FolderSourceDto>(sources.Length);
        foreach (var source in sources)
        {
            result.Add(FolderSourceDto.From(source, await ImportedTodayAsync(source.Id, cancellationToken)));
        }

        return result;
    }

    public async Task<FolderSourceDto> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var source = await RequireAsync(id, cancellationToken);
        return FolderSourceDto.From(source, await ImportedTodayAsync(id, cancellationToken));
    }

    public async Task<FolderSourceDto> CreateAsync(FolderSourceRequest request, CancellationToken cancellationToken = default)
    {
        var settings = await ValidateAsync(request, null, cancellationToken);
        var source = FolderSource.Create(TenantId, settings, _clock.GetUtcNow());
        await _sources.SaveAsync(source, cancellationToken);
        _logger.LogInformation("Watched folder {SourceId} created.", source.Id);
        return FolderSourceDto.From(source, 0);
    }

    public async Task<FolderSourceDto> UpdateAsync(Guid id, FolderSourceRequest request, CancellationToken cancellationToken = default)
    {
        var source = await RequireAsync(id, cancellationToken);
        var settings = await ValidateAsync(request, id, cancellationToken);
        var pathChanged = !string.Equals(settings.Path, source.Path, StringComparison.OrdinalIgnoreCase);
        source.Update(settings, _clock.GetUtcNow());
        if (pathChanged)
        {
            source.CheckAgain(_clock.GetUtcNow());
        }

        await _sources.SaveAsync(source, cancellationToken);
        _logger.LogInformation("Watched folder {SourceId} updated.", source.Id);
        return FolderSourceDto.From(source, await ImportedTodayAsync(id, cancellationToken));
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (!await _sources.DeleteAsync(TenantId, id, cancellationToken))
        {
            throw new FolderSourceNotFoundException(id);
        }

        _logger.LogInformation("Watched folder {SourceId} removed. Files in the folder were left as they are.", id);
    }

    public Task<FolderSourceDto> PauseAsync(Guid id, CancellationToken cancellationToken = default) =>
        ChangeAsync(id, (s, now) => s.Pause(now), cancellationToken);

    public Task<FolderSourceDto> ResumeAsync(Guid id, CancellationToken cancellationToken = default) =>
        ChangeAsync(id, (s, now) => s.Resume(now), cancellationToken);

    /// <summary>Clears "Needs attention" and scans at the next tick.</summary>
    public Task<FolderSourceDto> CheckAgainAsync(Guid id, CancellationToken cancellationToken = default) =>
        ChangeAsync(id, (s, now) => s.CheckAgain(now), cancellationToken);

    /// <summary>Checks a folder before saving. Never moves, reads or imports files.</summary>
    public Task<FolderTestResultDto> TestAsync(FolderSourceRequest request, CancellationToken cancellationToken = default)
    {
        var checks = new List<FolderCheckDto>();
        var (folder, error) = Policy.Resolve(request.Path);
        checks.Add(new FolderCheckDto("Allowed folder", folder is not null, error ?? "The folder is inside an allowed folder."));
        if (folder is null)
        {
            return Task.FromResult(new FolderTestResultDto(false, checks));
        }

        if (!_files.DirectoryExists(folder))
        {
            checks.Add(new FolderCheckDto("Folder exists", false, "Folder not found on the server."));
            return Task.FromResult(new FolderTestResultDto(false, checks));
        }

        checks.Add(new FolderCheckDto("Folder exists", true, null));

        IReadOnlyList<FolderFileInfo> files;
        try
        {
            files = _files.ListFiles(folder, request.IncludeSubfolders, ExcludedFolders(folder, request));
            checks.Add(new FolderCheckDto("Server can read", true, null));
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            checks.Add(new FolderCheckDto("Server can read", false, $"The server account cannot list this folder: {ex.Message}"));
            return Task.FromResult(new FolderTestResultDto(false, checks));
        }

        var canWrite = _files.CanWrite(folder);
        var action = string.Equals(request.AfterImport, nameof(FolderAfterImport.Delete), StringComparison.OrdinalIgnoreCase) ? "delete" : "move";
        checks.Add(new FolderCheckDto("Server can change files", canWrite,
            canWrite ? null : $"The server account needs Modify rights to {action} imported files."));

        var types = (request.FileTypes ?? Array.Empty<string>()).ToArray();
        var waiting = files.Count(f => !f.IsHiddenOrSystem && !FolderIntakeRules.IsTemporary(f.Name)
            && FolderIntakeRules.TypeOf(f.Name) is { } t && types.Contains(t, StringComparer.OrdinalIgnoreCase)
            && FolderIntakeRules.MatchesPattern(f.Name, request.NamePattern));
        checks.Add(new FolderCheckDto("Files waiting", true, waiting == 0 ? "No matching files right now." : $"{waiting} matching file{(waiting == 1 ? string.Empty : "s")} will be imported."));

        return Task.FromResult(new FolderTestResultDto(checks.All(c => c.Passed), checks));
    }

    /// <summary>Lists subfolders for the folder picker. With no path, lists the allowed roots.</summary>
    public FolderBrowseDto Browse(string? path)
    {
        var policy = Policy;
        if (string.IsNullOrWhiteSpace(path))
        {
            return new FolderBrowseDto(null, null, policy.Roots.Where(_files.DirectoryExists).ToArray());
        }

        var (folder, error) = policy.Resolve(path);
        if (folder is null)
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", error ?? "The folder is not allowed.") });
        }

        if (!_files.DirectoryExists(folder))
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", "Folder not found on the server.") });
        }

        var parentPath = System.IO.Path.GetDirectoryName(folder);
        var parent = policy.Roots.Contains(folder, StringComparer.OrdinalIgnoreCase) || parentPath is null || !policy.IsAllowed(parentPath) ? null : parentPath;
        IReadOnlyList<string> children;
        try
        {
            children = _files.ListDirectories(folder).Where(d => !_files.IsReparsePoint(d)).OrderBy(d => d, StringComparer.OrdinalIgnoreCase).ToArray();
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", $"The server cannot list this folder: {ex.Message}") });
        }

        return new FolderBrowseDto(folder, parent, children);
    }

    private async Task<FolderSourceSettings> ValidateAsync(FolderSourceRequest request, Guid? currentId, CancellationToken cancellationToken)
    {
        var settings = ToSettings(request);
        FolderSource.Validate(settings);

        var (folder, error) = Policy.Resolve(settings.Path);
        if (folder is null)
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", error ?? "The folder is not allowed.") });
        }

        if (!_files.DirectoryExists(folder))
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", "Folder not found on the server.") });
        }

        foreach (var other in await _sources.ListAllAsync(cancellationToken))
        {
            if (other.Id == currentId)
            {
                continue;
            }

            var otherPath = Policy.Resolve(other.Path).Path ?? other.Path;
            if (Overlaps(folder, otherPath, settings.IncludeSubfolders) || Overlaps(otherPath, folder, other.IncludeSubfolders))
            {
                var owner = other.TenantId == TenantId ? $"\"{other.Name}\"" : "another workspace";
                throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("path", $"This folder is already watched by {owner}.") });
            }
        }

        return settings with { Path = folder };
    }

    /// <summary>True when <paramref name="path"/> is <paramref name="watched"/> or, for a recursive watch, below it.</summary>
    private static bool Overlaps(string path, string watched, bool watchedRecursive)
    {
        if (string.Equals(path.TrimEnd('\\', '/'), watched.TrimEnd('\\', '/'), StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        if (!watchedRecursive)
        {
            return false;
        }

        var prefix = watched.EndsWith(System.IO.Path.DirectorySeparatorChar) ? watched : watched + System.IO.Path.DirectorySeparatorChar;
        return path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
    }

    private static IReadOnlyCollection<string> ExcludedFolders(string folder, FolderSourceRequest request)
    {
        var excluded = new List<string>();
        if (FolderIntakeRules.IsSingleFolderName(request.FailedFolder)) excluded.Add(System.IO.Path.Combine(folder, request.FailedFolder.Trim()));
        if (FolderIntakeRules.IsSingleFolderName(request.ProcessedFolder)) excluded.Add(System.IO.Path.Combine(folder, request.ProcessedFolder!.Trim()));
        return excluded;
    }

    private static FolderSourceSettings ToSettings(FolderSourceRequest request)
    {
        if (!Enum.TryParse<FolderAfterImport>(request.AfterImport, ignoreCase: true, out var afterImport) || !Enum.IsDefined(afterImport))
        {
            throw new FolderSourceValidationException(new[] { new FolderSourceValidationError("afterImport", "Choose Move or Delete.") });
        }

        return new FolderSourceSettings(
            request.Name ?? string.Empty,
            request.Path ?? string.Empty,
            request.IncludeSubfolders,
            request.FileTypes ?? Array.Empty<string>(),
            request.NamePattern,
            request.SettleSeconds,
            afterImport,
            request.ProcessedFolder,
            request.FailedFolder ?? string.Empty,
            request.MaxRetries,
            request.PollIntervalMinutes,
            request.Enabled);
    }

    private async Task<FolderSourceDto> ChangeAsync(Guid id, Action<FolderSource, DateTimeOffset> change, CancellationToken cancellationToken)
    {
        var source = await RequireAsync(id, cancellationToken);
        change(source, _clock.GetUtcNow());
        await _sources.SaveAsync(source, cancellationToken);
        return FolderSourceDto.From(source, await ImportedTodayAsync(id, cancellationToken));
    }

    private async Task<FolderSource> RequireAsync(Guid id, CancellationToken cancellationToken) =>
        await _sources.GetAsync(TenantId, id, cancellationToken) ?? throw new FolderSourceNotFoundException(id);

    private async Task<int> ImportedTodayAsync(Guid sourceId, CancellationToken cancellationToken)
    {
        var startOfDay = new DateTimeOffset(_clock.GetUtcNow().UtcDateTime.Date, TimeSpan.Zero);
        var (items, _) = await _activity.ListAsync(TenantId, sourceId, 1, TodayActivityScan, cancellationToken);
        return items.Count(a => a.Result == EmailActivityResult.Imported && a.OccurredOn >= startOfDay);
    }
}
~~~~

### 4. CREATE `src/BoldIdp.Application/FolderIntake/FolderIntakeProcessor.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **342 lines**.

~~~~csharp
using BoldIdp.Application.EmailIntake;
using BoldIdp.Domain.EmailIntake;
using BoldIdp.Domain.FolderIntake;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BoldIdp.Application.FolderIntake;

/// <summary>Scans one watched folder and imports its files (S-009D §4).</summary>
public sealed class FolderIntakeProcessor
{
    /// <summary>Shown as the "Subject" of folder rows in the shared Source activity log.</summary>
    public const string ActivitySubject = "Watched folder";

    private readonly IFolderSourceRepository _sources;
    private readonly IEmailActivityRepository _activity;
    private readonly IFolderFileSystem _files;
    private readonly IFolderDocumentIngestor _ingestor;
    private readonly IEmailIntakeState _state;
    private readonly FolderIntakeOptions _options;
    private readonly TimeProvider _clock;
    private readonly ILogger<FolderIntakeProcessor> _logger;

    public FolderIntakeProcessor(
        IFolderSourceRepository sources,
        IEmailActivityRepository activity,
        IFolderFileSystem files,
        IFolderDocumentIngestor ingestor,
        IEmailIntakeState state,
        IOptions<FolderIntakeOptions> options,
        TimeProvider clock,
        ILogger<FolderIntakeProcessor> logger)
    {
        _sources = sources;
        _activity = activity;
        _files = files;
        _ingestor = ingestor;
        _state = state;
        _options = options.Value;
        _clock = clock;
        _logger = logger;
    }

    /// <summary>Runs one scan. Folder problems set NeedsAttention instead of throwing.</summary>
    public async Task RunAsync(FolderSource source, CancellationToken cancellationToken = default)
    {
        source.RecordCheck(_clock.GetUtcNow());
        var (folder, pathError) = new FolderPathPolicy(_files, _options.AllowedRoots).Resolve(source.Path);
        if (folder is null)
        {
            await FailFolderAsync(source, pathError ?? "The folder is not allowed.", cancellationToken);
            return;
        }

        try
        {
            if (!_files.DirectoryExists(folder))
            {
                await FailFolderAsync(source, "Folder not found. It may have been renamed or removed.", cancellationToken);
                return;
            }

            var failedFolder = Path.Combine(folder, source.FailedFolder);
            var processedFolder = source.AfterImport == FolderAfterImport.Move && source.ProcessedFolder is not null ? Path.Combine(folder, source.ProcessedFolder) : null;
            _files.EnsureDirectory(failedFolder);
            if (processedFolder is not null) _files.EnsureDirectory(processedFolder);

            var excluded = new List<string> { failedFolder };
            if (processedFolder is not null) excluded.Add(processedFolder);

            var candidates = _files.ListFiles(folder, source.IncludeSubfolders, excluded)
                .Where(f => !f.IsHiddenOrSystem && !FolderIntakeRules.IsTemporary(f.Name))
                .OrderBy(f => f.LastWriteUtc)
                .Take(Math.Max(1, _options.MaxFilesPerScan))
                .ToArray();

            foreach (var file in candidates)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (!await ProcessFileAsync(source, file, processedFolder, failedFolder, cancellationToken))
                {
                    return; // the folder was marked NeedsAttention; stop this scan
                }
            }
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            await FailFolderAsync(source, $"The server cannot read or change this folder: {ex.Message}", cancellationToken);
            return;
        }

        await SaveCheckAsync(source, cancellationToken);
    }

    /// <summary>Returns false when the scan must stop (the folder needs attention).</summary>
    private async Task<bool> ProcessFileAsync(FolderSource source, FolderFileInfo file, string? processedFolder, string failedFolder, CancellationToken cancellationToken)
    {
        var key = $"{file.FullPath}|{file.Length}|{file.LastWriteUtc.UtcTicks}";
        var type = FolderIntakeRules.TypeOf(file.Name);
        if (type is null || !source.FileTypes.Contains(type, StringComparer.OrdinalIgnoreCase))
        {
            await SkipOnceAsync(source, file, key, "File type not selected for this folder.", cancellationToken);
            return true;
        }

        if (!FolderIntakeRules.MatchesPattern(file.Name, source.NamePattern))
        {
            await SkipOnceAsync(source, file, key, $"File name does not match \"{source.NamePattern}\".", cancellationToken);
            return true;
        }

        // Half-copied scans: wait until the file has not changed for the settle time.
        if (_clock.GetUtcNow() - file.LastWriteUtc < TimeSpan.FromSeconds(source.SettleSeconds))
        {
            return true;
        }

        var maxBytes = Math.Max(1, _options.MaxFileSizeMb) * 1024L * 1024L;
        if (file.Length == 0 || file.Length > maxBytes)
        {
            var reason = file.Length == 0 ? "Empty file." : $"Larger than the {_options.MaxFileSizeMb} MB limit.";
            return await MoveToFailedAsync(source, file, key, failedFolder, reason, cancellationToken);
        }

        byte[]? content;
        try
        {
            content = await _files.TryReadExclusiveAsync(file.FullPath, cancellationToken);
        }
        catch (FileNotFoundException)
        {
            return true; // removed between listing and reading
        }
        catch (DirectoryNotFoundException)
        {
            return true;
        }

        if (content is null)
        {
            return true; // still open in another program; next scan
        }

        Guid documentId;
        try
        {
            documentId = await _ingestor.IngestAsync(source.TenantId, file.Name, content, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var attempts = _state.RecordFailure(source.Id, key);
            _logger.LogWarning("Watched folder {SourceId}: a file failed to import (attempt {Attempt}).", source.Id, attempts);
            if (attempts >= source.MaxRetries)
            {
                return await MoveToFailedAsync(source, file, key, failedFolder, $"Could not be imported: {ex.Message} Tried {attempts} time{(attempts == 1 ? string.Empty : "s")}", cancellationToken);
            }

            await LogAsync(source, file, EmailActivityResult.Failed, $"Could not be imported: {ex.Message} Will retry ({attempts} of {source.MaxRetries}).", Array.Empty<Guid>(), cancellationToken);
            return true;
        }

        try
        {
            string detail;
            if (processedFolder is not null)
            {
                var moved = _files.MoveToFolder(file.FullPath, processedFolder);
                detail = $"Moved to {source.ProcessedFolder}" + (Path.GetFileName(moved) != file.Name ? $" as {Path.GetFileName(moved)}." : ".");
            }
            else
            {
                _files.Delete(file.FullPath);
                detail = "File deleted from the folder.";
            }

            _state.Forget(source.Id, key);
            await LogAsync(source, file, EmailActivityResult.Imported, detail, new[] { documentId }, cancellationToken);
            return true;
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            // The document is in Bold IDP but the file stayed. Stop the folder so the next scan cannot import it twice.
            await LogAsync(source, file, EmailActivityResult.Failed, $"Imported, but the file could not be {(processedFolder is null ? "deleted" : "moved")}: {ex.Message}", new[] { documentId }, cancellationToken);
            await FailFolderAsync(source, $"The server imported \"{file.Name}\" but could not {(processedFolder is null ? "delete" : "move")} it. Give the server account Modify rights on the folder, remove the file, then click Check again.", cancellationToken);
            return false;
        }
    }

    private async Task<bool> MoveToFailedAsync(FolderSource source, FolderFileInfo file, string key, string failedFolder, string reason, CancellationToken cancellationToken)
    {
        try
        {
            var moved = _files.MoveToFolder(file.FullPath, failedFolder);
            _state.Forget(source.Id, key);
            await LogAsync(source, file, EmailActivityResult.Failed, $"{reason.TrimEnd('.')}. Moved to {source.FailedFolder}" + (Path.GetFileName(moved) != file.Name ? $" as {Path.GetFileName(moved)}." : "."), Array.Empty<Guid>(), cancellationToken);
            return true;
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            await FailFolderAsync(source, $"\"{file.Name}\" failed and could not be moved to {source.FailedFolder}: {ex.Message}", cancellationToken);
            return false;
        }
    }

    private async Task SkipOnceAsync(FolderSource source, FolderFileInfo file, string key, string reason, CancellationToken cancellationToken)
    {
        if (_state.TryMarkSkipped(source.Id, key))
        {
            await LogAsync(source, file, EmailActivityResult.Skipped, reason, Array.Empty<Guid>(), cancellationToken);
        }
    }

    private async Task FailFolderAsync(FolderSource source, string reason, CancellationToken cancellationToken)
    {
        source.MarkNeedsAttention(reason, _clock.GetUtcNow());
        await SaveCheckAsync(source, cancellationToken);
        await _activity.AddAsync(new EmailActivity(Guid.NewGuid(), source.TenantId, source.Id, source.Name, _clock.GetUtcNow(), "—", ActivitySubject, 0, EmailActivityResult.Failed, reason, Array.Empty<Guid>(), _clock.GetUtcNow()), cancellationToken);
        _logger.LogWarning("Watched folder {SourceId} needs attention.", source.Id);
    }

    /// <summary>Saves the scan outcome onto the latest stored copy, so an edit or pause made during the scan is kept.</summary>
    private async Task SaveCheckAsync(FolderSource scanned, CancellationToken cancellationToken)
    {
        var latest = await _sources.GetAsync(scanned.TenantId, scanned.Id, cancellationToken);
        if (latest is null)
        {
            return;
        }

        if (!ReferenceEquals(latest, scanned))
        {
            latest.RecordCheck(scanned.LastCheckedOn ?? _clock.GetUtcNow());
            if (scanned.ConnectionError is not null && latest.ConnectionError is null && string.Equals(latest.Path, scanned.Path, StringComparison.OrdinalIgnoreCase))
            {
                latest.MarkNeedsAttention(scanned.ConnectionError, _clock.GetUtcNow());
            }
        }

        await _sources.SaveAsync(latest, cancellationToken);
    }

    private Task LogAsync(FolderSource source, FolderFileInfo file, EmailActivityResult result, string detail, IReadOnlyList<Guid> documentIds, CancellationToken cancellationToken) =>
        _activity.AddAsync(new EmailActivity(Guid.NewGuid(), source.TenantId, source.Id, source.Name, file.LastWriteUtc, file.Name, ActivitySubject, 1, result, detail, documentIds.ToArray(), _clock.GetUtcNow()), cancellationToken);
}

/// <summary>Finds due folders and scans each one once, one scan per folder at a time.</summary>
public sealed class FolderIntakeScheduler
{
    private readonly IFolderSourceRepository _sources;
    private readonly IEmailSourceLock _lock;
    private readonly FolderIntakeProcessor _processor;
    private readonly TimeProvider _clock;
    private readonly ILogger<FolderIntakeScheduler> _logger;

    public FolderIntakeScheduler(IFolderSourceRepository sources, IEmailSourceLock sourceLock, FolderIntakeProcessor processor, TimeProvider clock, ILogger<FolderIntakeScheduler> logger)
    {
        _sources = sources;
        _lock = sourceLock;
        _processor = processor;
        _clock = clock;
        _logger = logger;
    }

    public async Task<int> RunOnceAsync(CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow();
        var scanned = 0;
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
                scanned++;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Scanning watched folder {SourceId} failed; it runs again at its next interval.", source.Id);
            }
        }

        return scanned;
    }
}

/// <summary>Runs the folder scheduler every <see cref="FolderIntakeOptions.TickSeconds"/> while allowed roots are configured.</summary>
public sealed class FolderIntakeHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly IOptionsMonitor<FolderIntakeOptions> _options;
    private readonly ILogger<FolderIntakeHostedService> _logger;

    public FolderIntakeHostedService(IServiceScopeFactory scopes, IOptionsMonitor<FolderIntakeOptions> options, ILogger<FolderIntakeHostedService> logger)
    {
        _scopes = scopes;
        _options = options;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(1, _options.CurrentValue.TickSeconds)));
        do
        {
            if (!_options.CurrentValue.IsEnabled)
            {
                continue;
            }

            try
            {
                using var scope = _scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<FolderIntakeScheduler>().RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Watched folder pass failed; it will run again at the next interval.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
~~~~

### 5. CREATE `src/BoldIdp.Application/FolderIntake/FolderIntakeRegistration.cs`

New file. Write the content below exactly, every line, nothing changed. Expected length: **47 lines**.

~~~~csharp
using BoldIdp.Application.Documents;
using BoldIdp.Application.EmailIntake;
using BoldIdp.Contracts.Documents;
using MediatR;
using Microsoft.Extensions.DependencyInjection;

namespace BoldIdp.Application.FolderIntake;

/// <summary>Sends one file through <see cref="UploadDocumentCommand"/> with SourceSystem "Folder" — the same path as a manual upload.</summary>
public sealed class MediatorFolderDocumentIngestor : IFolderDocumentIngestor
{
    public const string SourceSystem = "Folder";

    private readonly IServiceScopeFactory _scopes;

    public MediatorFolderDocumentIngestor(IServiceScopeFactory scopes) => _scopes = scopes;

    public async Task<Guid> IngestAsync(Guid tenantId, string fileName, byte[] content, CancellationToken cancellationToken = default)
    {
        using var scope = _scopes.CreateScope();
        var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();
        var response = await mediator.Send(new UploadDocumentCommand(new UploadDocumentRequest
        {
            TenantId = tenantId,
            FileName = fileName,
            ContentType = MediatorEmailDocumentIngestor.NormalizeContentType(fileName, null),
            ContentBytes = content,
            SourceSystem = SourceSystem
        }), cancellationToken);
        return response.DocumentId;
    }
}

public static class FolderIntakeApplicationRegistration
{
    /// <summary>Application services for S-009D. Infrastructure supplies the file system and the folder repository.</summary>
    public static IServiceCollection AddFolderIntakeApplication(this IServiceCollection services)
    {
        services.AddOptions<FolderIntakeOptions>().BindConfiguration(FolderIntakeOptions.SectionName);
        services.AddSingleton<IFolderDocumentIngestor, MediatorFolderDocumentIngestor>();
        services.AddScoped<FolderSourceService>();
        services.AddScoped<FolderIntakeProcessor>();
        services.AddScoped<FolderIntakeScheduler>();
        services.AddHostedService<FolderIntakeHostedService>();
        return services;
    }
}
~~~~

---

When every file above is done, continue with Part 5.
