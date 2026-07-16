//+------------------------------------------------------------------+
//|  Prime Chopper — MT4/MT5 file bridge reference                    |
//|                                                                    |
//|  Include this in your EA. It provides two functions:               |
//|    PC_WriteTelemetry()  — snapshot + trades → account.json etc.    |
//|    PC_ReadCommand()     — reads command.json (if present)          |
//|                                                                    |
//|  Files are exchanged inside the MT terminal's Files\ directory,    |
//|  which corresponds to the Bridge Service `MtDataPath`.             |
//+------------------------------------------------------------------+
#property strict

string PC_Iso(datetime t) {
    return TimeToString(t, TIME_DATE|TIME_SECONDS) ; // Extend to full ISO 8601 as needed
}

void PC_WriteFile(const string filename, const string content) {
    int h = FileOpen(filename, FILE_WRITE|FILE_TXT|FILE_ANSI);
    if (h == INVALID_HANDLE) return;
    FileWriteString(h, content);
    FileClose(h);
}

string PC_ReadCommand() {
    if (!FileIsExist("command.json")) return "";
    int h = FileOpen("command.json", FILE_READ|FILE_TXT|FILE_ANSI);
    if (h == INVALID_HANDLE) return "";
    string body = "";
    while (!FileIsEnding(h)) body += FileReadString(h);
    FileClose(h);
    FileDelete("command.json");
    return body;
}

// Example snapshot writer — adapt to your EA state.
void PC_WriteSnapshot(double balance, double equity, double margin, double freeMargin,
                      double floatingPnl, double todayProfit, double drawdownPct,
                      int openCount, int closedCount,
                      const string robotStatus /* running|paused|stopped */,
                      bool connOk, bool vpsOk)
{
    string j = StringFormat(
        "{\"balance\":%.4f,\"equity\":%.4f,\"margin\":%.4f,\"free_margin\":%.4f,"
        "\"floating_pnl\":%.4f,\"today_profit\":%.4f,\"drawdown_percent\":%.4f,"
        "\"open_trades_count\":%d,\"closed_trades_count\":%d,"
        "\"robot_status\":\"%s\",\"connection_status\":%s,\"vps_status\":%s}",
        balance, equity, margin, freeMargin, floatingPnl, todayProfit, drawdownPct,
        openCount, closedCount, robotStatus, connOk?"true":"false", vpsOk?"true":"false");
    PC_WriteFile("account.json", j);
}
