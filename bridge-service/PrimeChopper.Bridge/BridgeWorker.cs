using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly;
using Polly.Retry;

namespace PrimeChopper.Bridge;

public sealed class BridgeWorker : BackgroundService
{
    private readonly IHttpClientFactory _http;
    private readonly BridgeOptions _opts;
    private readonly ILogger<BridgeWorker> _log;
    private readonly AsyncRetryPolicy _retry;
    private DateTimeOffset _lastHeartbeat = DateTimeOffset.MinValue;

    public BridgeWorker(IHttpClientFactory http, IOptions<BridgeOptions> opts, ILogger<BridgeWorker> log)
    {
        _http = http; _opts = opts.Value; _log = log;
        _retry = Policy.Handle<Exception>()
            .WaitAndRetryAsync(5, a => TimeSpan.FromSeconds(Math.Min(30, Math.Pow(2, a))),
                (ex, ts) => _log.LogWarning(ex, "Retrying after {Delay}s", ts.TotalSeconds));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _log.LogInformation("Prime Chopper Bridge starting. Backend={Url} Data={Path}", _opts.BackendUrl, _opts.MtDataPath);
        Directory.CreateDirectory(_opts.MtDataPath);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SendTelemetryAsync(stoppingToken);
                await FetchCommandsAsync(stoppingToken);
                if (DateTimeOffset.UtcNow - _lastHeartbeat > TimeSpan.FromSeconds(_opts.HeartbeatSeconds))
                {
                    await HeartbeatAsync(stoppingToken);
                    _lastHeartbeat = DateTimeOffset.UtcNow;
                }
            }
            catch (Exception ex) { _log.LogError(ex, "Cycle failed"); }
            await Task.Delay(TimeSpan.FromSeconds(_opts.PollSeconds), stoppingToken);
        }
    }

    private async Task SendTelemetryAsync(CancellationToken ct)
    {
        var payload = ReadTelemetryFromDisk();
        if (payload is null) return;
        await _retry.ExecuteAsync(async () =>
        {
            using var c = _http.CreateClient("backend");
            var res = await c.PostAsJsonAsync("api/public/bridge/telemetry", payload, ct);
            res.EnsureSuccessStatusCode();
        });
    }

    private object? ReadTelemetryFromDisk()
    {
        // The EA writes these files atomically. Missing files are OK (EA may not be running yet).
        var accountFile = Path.Combine(_opts.MtDataPath, "account.json");
        var openFile = Path.Combine(_opts.MtDataPath, "open_trades.json");
        var closedFile = Path.Combine(_opts.MtDataPath, "closed_trades.json");
        var logsFile = Path.Combine(_opts.MtDataPath, "logs.json");
        if (!File.Exists(accountFile)) return null;

        JsonElement? snap = null;
        try { snap = JsonDocument.Parse(File.ReadAllText(accountFile)).RootElement; } catch { }

        JsonElement? open = null;
        if (File.Exists(openFile)) try { open = JsonDocument.Parse(File.ReadAllText(openFile)).RootElement; } catch { }
        JsonElement? closed = null;
        if (File.Exists(closedFile)) try { closed = JsonDocument.Parse(File.ReadAllText(closedFile)).RootElement; } catch { }
        JsonElement? logs = null;
        if (File.Exists(logsFile))
        {
            try { logs = JsonDocument.Parse(File.ReadAllText(logsFile)).RootElement; }
            catch { }
            try { File.Delete(logsFile); } catch { }
        }

        return new
        {
            agent = $"PrimeChopper-Bridge/1.0 ({Environment.MachineName})",
            snapshot = snap,
            open_trades = open,
            closed_trades = closed,
            logs = logs,
        };
    }

    private async Task FetchCommandsAsync(CancellationToken ct)
    {
        using var c = _http.CreateClient("backend");
        var res = await c.GetAsync("api/public/bridge/commands", ct);
        if (!res.IsSuccessStatusCode) { _log.LogWarning("Commands fetch: {Status}", res.StatusCode); return; }
        using var s = await res.Content.ReadAsStreamAsync(ct);
        var doc = await JsonDocument.ParseAsync(s, cancellationToken: ct);
        var cmds = doc.RootElement.GetProperty("commands");
        foreach (var cmd in cmds.EnumerateArray())
        {
            var id = cmd.GetProperty("id").GetString()!;
            try
            {
                await WriteCommandForEaAsync(cmd, ct);
                await AckAsync(id, true, null, ct);
            }
            catch (Exception ex)
            {
                _log.LogError(ex, "Command {Id} failed", id);
                await AckAsync(id, false, ex.Message, ct);
            }
        }
    }

    private async Task WriteCommandForEaAsync(JsonElement cmd, CancellationToken ct)
    {
        // Write atomically to command.json — EA polls this file and deletes after execution.
        var dst = Path.Combine(_opts.MtDataPath, "command.json");
        var tmp = dst + ".tmp";
        await File.WriteAllTextAsync(tmp, cmd.GetRawText(), ct);
        File.Move(tmp, dst, overwrite: true);
        _log.LogInformation("Wrote command {Cmd} to {Path}", cmd.GetProperty("command").GetString(), dst);
    }

    private async Task AckAsync(string id, bool ok, string? error, CancellationToken ct)
    {
        using var c = _http.CreateClient("backend");
        await c.PostAsJsonAsync("api/public/bridge/ack", new { id, ok, error }, ct);
    }

    private async Task HeartbeatAsync(CancellationToken ct)
    {
        using var c = _http.CreateClient("backend");
        await c.PostAsJsonAsync("api/public/bridge/heartbeat", new { }, ct);
    }
}
