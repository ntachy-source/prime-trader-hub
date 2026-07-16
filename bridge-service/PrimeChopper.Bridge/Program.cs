using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Serilog;
using PrimeChopper.Bridge;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddWindowsService(o => o.ServiceName = "PrimeChopperBridge");

Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .WriteTo.Console()
    .WriteTo.File("logs/bridge-.log", rollingInterval: RollingInterval.Day, retainedFileCountLimit: 14)
    .CreateLogger();
builder.Services.AddSerilog();

builder.Services.Configure<BridgeOptions>(builder.Configuration.GetSection("Bridge"));
builder.Services.AddHttpClient("backend", (sp, c) => {
    var opts = builder.Configuration.GetSection("Bridge").Get<BridgeOptions>()!;
    c.BaseAddress = new Uri(opts.BackendUrl.TrimEnd('/') + "/");
    c.DefaultRequestHeaders.Add("X-Api-Key", opts.ApiKey);
    c.DefaultRequestHeaders.UserAgent.ParseAdd("PrimeChopper-Bridge/1.0");
    c.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddHostedService<BridgeWorker>();

var host = builder.Build();
await host.RunAsync();
