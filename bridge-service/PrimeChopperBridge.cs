// ============================================================
// Prime Chopper Bridge Service (Single File Edition)
// A lightweight .NET 8 worker that connects a MetaTrader 5
// Expert Advisor on a Windows VPS to the Prime Chopper backend.
//
// Target: .NET 8 Console/Worker (or compile with `dotnet new worker`)
// Backend: https://project--a8046693-0c8e-45bf-8f4d-dcc1a79b2549.lovable.app
// Protocol version: 1.0
// ============================================================

using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;

namespace PrimeChopper.Bridge
{
    // ============================================================
    // Configuration
    // ============================================================
    public class BridgeConfig
    {
        public string BackendUrl { get; set; } = "https://project--a8046693-0c8e-45bf-8f4d-dcc1a79b2549.lovable.app";
        public string ApiKey { get; set; } = "YOUR_API_KEY_HERE";
        public string MtAccountNumber { get; set; } = "YOUR_MT5_ACCOUNT_NUMBER";
        public string MtServerName { get; set; } = "YOUR_BROKER_SERVER";
        public string MtDataPath { get; set; } = "C:\\Users\\Administrator\\AppData\\Roaming\\MetaQuotes\\Terminal";
        public int PollIntervalMs { get; set; } = 5000;
        public int HeartbeatIntervalMs { get; set; } = 30000;
        public int CommandPollIntervalMs { get; set; } = 5000;
        public string LogFileName { get; set; } = "prime-chopper-bridge.log";
    }

    // ============================================================
    // Shared API DTOs (must match backend contract)
    // ============================================================
    public class HeartbeatPayload
    {
        [JsonPropertyName("accountNumber")] public string AccountNumber { get; set; }
        [JsonPropertyName("server")] public string Server { get; set; }
        [JsonPropertyName("bridgeVersion")] public string BridgeVersion { get; set; } = "1.0.0";
        [JsonPropertyName("terminalBuild")] public string TerminalBuild { get; set; }
        [JsonPropertyName("timestamp")] public string Timestamp { get; set; }
    }

    public class AccountSnapshotPayload
    {
        [JsonPropertyName("accountNumber")] public string AccountNumber { get; set; }
        [JsonPropertyName("balance")] public decimal Balance { get; set; }
        [JsonPropertyName("equity")] public decimal Equity { get; set; }
        [JsonPropertyName("margin")] public decimal Margin { get; set; }
        [JsonPropertyName("freeMargin")] public decimal FreeMargin { get; set; }
        [JsonPropertyName("marginLevel")] public decimal MarginLevel { get; set; }
        [JsonPropertyName("openPl")] public decimal OpenPl { get; set; }
        [JsonPropertyName("floatingDrawdownPct")] public decimal FloatingDrawdownPct { get; set; }
        [JsonPropertyName("timestamp")] public string Timestamp { get; set; }
    }

    public class TradePayload
    {
        [JsonPropertyName("ticket")] public string Ticket { get; set; }
        [JsonPropertyName("accountNumber")] public string AccountNumber { get; set; }
        [JsonPropertyName("symbol")] public string Symbol { get; set; }
        [JsonPropertyName("operation")] public string Operation { get; set; } // BUY / SELL / BUY_LIMIT / etc.
        [JsonPropertyName("lots")] public decimal Lots { get; set; }
        [JsonPropertyName("openPrice")] public decimal OpenPrice { get; set; }
        [JsonPropertyName("openTime")] public string OpenTime { get; set; }
        [JsonPropertyName("closePrice")] public decimal? ClosePrice { get; set; }
        [JsonPropertyName("closeTime")] public string CloseTime { get; set; }
        [JsonPropertyName("stopLoss")] public decimal? StopLoss { get; set; }
        [JsonPropertyName("takeProfit")] public decimal? TakeProfit { get; set; }
        [JsonPropertyName("swap")] public decimal Swap { get; set; }
        [JsonPropertyName("commission")] public decimal Commission { get; set; }
        [JsonPropertyName("profit")] public decimal Profit { get; set; }
        [JsonPropertyName("comment")] public string Comment { get; set; }
        [JsonPropertyName("magic")] public string Magic { get; set; }
    }

    public class LogPayload
    {
        [JsonPropertyName("accountNumber")] public string AccountNumber { get; set; }
        [JsonPropertyName("level")] public string Level { get; set; } = "info";
        [JsonPropertyName("source")] public string Source { get; set; } = "bridge";
        [JsonPropertyName("message")] public string Message { get; set; }
        [JsonPropertyName("metadata")] public Dictionary<string, object> Metadata { get; set; }
        [JsonPropertyName("timestamp")] public string Timestamp { get; set; }
    }

    public class CommandAckPayload
    {
        [JsonPropertyName("commandId")] public string CommandId { get; set; }
        [JsonPropertyName("accountNumber")] public string AccountNumber { get; set; }
        [JsonPropertyName("status")] public string Status { get; set; } = "completed"; // completed / failed / rejected
        [JsonPropertyName("result")] public string Result { get; set; }
        [JsonPropertyName("error")] public string Error { get; set; }
        [JsonPropertyName("timestamp")] public string Timestamp { get; set; }
    }

    public class RobotCommandDto
    {
        [JsonPropertyName("id")] public string Id { get; set; }
        [JsonPropertyName("account_id")] public string AccountId { get; set; }
        [JsonPropertyName("kind")] public string Kind { get; set; }
        [JsonPropertyName("payload")] public JsonElement Payload { get; set; }
    }

    // ============================================================
    // Program
    // ============================================================
    public class Program
    {
        private static BridgeConfig _config;
        private static HttpClient _client;
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        public static async Task Main(string[] args)
        {
            _config = LoadConfig();
            _client = new HttpClient();
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _config.ApiKey);
            _client.DefaultRequestHeaders.Add("X-Bridge-Version", "1.0.0");
            _client.Timeout = TimeSpan.FromSeconds(60);

            Console.WriteLine("Prime Chopper Bridge v1.0.0");
            Console.WriteLine($"Backend: {_config.BackendUrl}");
            Console.WriteLine($"Account: {_config.MtAccountNumber} on {_config.MtServerName}");

            var cts = new CancellationTokenSource();
            Console.CancelKeyPress += (_, e) => { e.Cancel = true; cts.Cancel(); };

            // Background loops
            var heartbeatTask = RunHeartbeatLoop(cts.Token);
            var telemetryTask = RunTelemetryLoop(cts.Token);
            var commandTask = RunCommandLoop(cts.Token);

            await Task.WhenAll(heartbeatTask, telemetryTask, commandTask);
        }

        // ============================================================
        // Config
        // ============================================================
        private static BridgeConfig LoadConfig()
        {
            var path = "appsettings.json";
            try
            {
                if (File.Exists(path))
                {
                    var json = File.ReadAllText(path);
                    return JsonSerializer.Deserialize<BridgeConfig>(json) ?? new BridgeConfig();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Warning: could not read appsettings.json: {ex.Message}");
            }
            return new BridgeConfig();
        }

        // ============================================================
        // Loops
        // ============================================================
        private static async Task RunHeartbeatLoop(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    await SendHeartbeat();
                }
                catch (Exception ex)
                {
                    Log("error", "heartbeat", ex.Message);
                }
                await Task.Delay(_config.HeartbeatIntervalMs, ct);
            }
        }

        private static async Task RunTelemetryLoop(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    var account = ReadMtAccountSnapshot();
                    if (account != null)
                    {
                        await Post("/api/public/bridge/telemetry", account);
                    }

                    var openTrades = ReadMtOpenTrades();
                    foreach (var trade in openTrades)
                    {
                        await Post("/api/public/bridge/trades", trade);
                    }
                }
                catch (Exception ex)
                {
                    Log("error", "telemetry", ex.Message);
                }
                await Task.Delay(_config.PollIntervalMs, ct);
            }
        }

        private static async Task RunCommandLoop(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    var commands = await GetPendingCommands();
                    foreach (var cmd in commands)
                    {
                        var ack = ExecuteCommand(cmd);
                        await Post("/api/public/bridge/commands/ack", ack);
                    }
                }
                catch (Exception ex)
                {
                    Log("error", "commands", ex.Message);
                }
                await Task.Delay(_config.CommandPollIntervalMs, ct);
            }
        }

        // ============================================================
        // Backend API helpers
        // ============================================================
        private static async Task SendHeartbeat()
        {
            var payload = new HeartbeatPayload
            {
                AccountNumber = _config.MtAccountNumber,
                Server = _config.MtServerName,
                Timestamp = DateTime.UtcNow.ToString("O"),
                TerminalBuild = GetTerminalBuild()
            };
            await Post("/api/public/bridge/heartbeat", payload);
        }

        private static async Task<List<RobotCommandDto>> GetPendingCommands()
        {
            var url = $"/api/public/bridge/commands?account={Uri.EscapeDataString(_config.MtAccountNumber)}";
            var response = await _client.GetAsync(_config.BackendUrl + url);
            response.EnsureSuccessStatusCode();
            var json = await response.Content.ReadAsStringAsync();
            return JsonSerializer.Deserialize<List<RobotCommandDto>>(json, JsonOptions) ?? new List<RobotCommandDto>();
        }

        private static async Task Post<T>(string path, T payload) where T : class
        {
            var response = await _client.PostAsJsonAsync(_config.BackendUrl + path, payload, JsonOptions);
            response.EnsureSuccessStatusCode();
            Log("info", "api", $"POST {path} -> {(int)response.StatusCode}");
        }

        // ============================================================
        // MT5 / File-protocol integration
        // Replace these with your MQL5 calls or file watchers if you
        // prefer the file-based protocol in docs/EA_PROTOCOL.md.
        // ============================================================
        private static AccountSnapshotPayload ReadMtAccountSnapshot()
        {
            // TODO: read from MT5 terminal via MT5 API or read the file
            // dropped by the EA. Example fallback values:
            return new AccountSnapshotPayload
            {
                AccountNumber = _config.MtAccountNumber,
                Balance = 0,
                Equity = 0,
                Margin = 0,
                FreeMargin = 0,
                MarginLevel = 0,
                OpenPl = 0,
                FloatingDrawdownPct = 0,
                Timestamp = DateTime.UtcNow.ToString("O")
            };
        }

        private static List<TradePayload> ReadMtOpenTrades()
        {
            // TODO: read open positions from MT5. Return empty until
            // the EA integration is complete.
            return new List<TradePayload>();
        }

        private static CommandAckPayload ExecuteCommand(RobotCommandDto cmd)
        {
            // TODO: map command kind to MT5 actions:
            //   "start", "stop", "pause", "resume", "set_risk", "set_lot_size"
            return new CommandAckPayload
            {
                CommandId = cmd.Id,
                AccountNumber = _config.MtAccountNumber,
                Status = "completed",
                Result = $"Executed {cmd.Kind}",
                Timestamp = DateTime.UtcNow.ToString("O")
            };
        }

        // ============================================================
        // Utilities
        // ============================================================
        private static string GetTerminalBuild()
        {
            // TODO: read actual MT5 terminal build.
            return "0";
        }

        private static void Log(string level, string source, string message)
        {
            var line = $"{DateTime.UtcNow:O} [{level}] {source}: {message}";
            Console.WriteLine(line);
            try
            {
                File.AppendAllText(_config.LogFileName, line + Environment.NewLine);
            }
            catch { /* ignore logging failures */ }
        }
    }
}
