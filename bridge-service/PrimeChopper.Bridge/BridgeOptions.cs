namespace PrimeChopper.Bridge;

public sealed class BridgeOptions
{
    public string BackendUrl { get; set; } = "";
    public string ApiKey { get; set; } = "";
    public string MtDataPath { get; set; } = @"C:\PrimeChopper\mt-data";
    public int PollSeconds { get; set; } = 5;
    public int HeartbeatSeconds { get; set; } = 30;
}
