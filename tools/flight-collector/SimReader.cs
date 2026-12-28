using System;
using System.Globalization;
using System.IO;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Threading;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.FlightSimulator.SimConnect;

internal sealed class SimReader : NativeWindow, IDisposable
{
    private const int SimMessage = 0x0402;
    private readonly SimConnect sim;
    private enum Request { Aircraft, Facility }
    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct Airport { public double Latitude, Longitude; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct Stand
    {
        public int Name, Suffix;
        public uint Number;
        public float Heading, Radius, X, Z;
    }
    private sealed class Facility
    {
        public string Code;
        public Airport? Reference;
        public readonly List<Stand> Stands = new List<Stand>();
    }
    private readonly ConcurrentQueue<string> queue = new ConcurrentQueue<string>();
    private readonly Dictionary<uint, Facility> facilities = new Dictionary<uint, Facility>();
    private readonly System.Windows.Forms.Timer facilityTimer = new System.Windows.Forms.Timer();
    private uint facilitySequence = 10;

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct Frame
    {
        public double Latitude, Longitude, Agl, Speed, Forward, Heading, Vertical;
        public double OnGround, Pushback, GsxFrozen, ParkingBrake, Touchdown;
    }

    private SimReader()
    {
        CreateHandle(new CreateParams());
        try
        {
            sim = new SimConnect("Denis Aviation (read only)", Handle, SimMessage, null, 0);
            Add("PLANE LATITUDE", "degrees");
            Add("PLANE LONGITUDE", "degrees");
            Add("PLANE ALT ABOVE GROUND", "feet");
            Add("GROUND VELOCITY", "knots");
            Add("VELOCITY BODY Z", "feet per second");
            Add("PLANE HEADING DEGREES TRUE", "degrees");
            Add("VERTICAL SPEED", "feet per minute");
            Add("SIM ON GROUND", "Bool");
            Add("PUSHBACK ATTACHED", "Bool");
            Add("L:FSDT_VAR_Frozen", "number");
            Add("BRAKE PARKING POSITION", "Bool");
            // The speed along the ground normal at the last touchdown; it stays until the next one.
            Add("PLANE TOUCHDOWN NORMAL VELOCITY", "feet per second");
            sim.RegisterDataDefineStruct<Frame>(Request.Aircraft);
            sim.OnRecvException += (sender, data) =>
            {
                Console.Error.WriteLine("SimConnect exception " + data.dwException);
            };
            sim.OnRecvQuit += (sender, data) => Application.ExitThread();
            sim.OnRecvSimobjectData += ReceiveAircraft;
            ConfigureFacilities();
            facilityTimer.Interval = 250;
            facilityTimer.Tick += (sender, args) => RequestQueuedAirport();
            facilityTimer.Start();
            var commands = new Thread(ReadCommands) { IsBackground = true };
            commands.Start();
            sim.RequestDataOnSimObject(Request.Aircraft, Request.Aircraft,
                SimConnect.SIMCONNECT_OBJECT_ID_USER, SIMCONNECT_PERIOD.SECOND, 0, 0, 0, 0);
        }
        catch
        {
            DestroyHandle();
            if (sim != null) sim.Dispose();
            throw;
        }
    }

    private void Add(string name, string units)
    {
        sim.AddToDataDefinition(Request.Aircraft, name, units, SIMCONNECT_DATATYPE.FLOAT64, 0, SimConnect.SIMCONNECT_UNUSED);
    }

    private static void ReceiveAircraft(SimConnect sender, SIMCONNECT_RECV_SIMOBJECT_DATA data)
    {
        if (data.dwRequestID != (uint)Request.Aircraft) return;
        var frame = (Frame)data.dwData[0];
        var values = new[] { frame.Latitude, frame.Longitude, frame.Agl, frame.Speed,
            frame.Forward, frame.Heading, frame.Vertical, frame.OnGround, frame.Pushback, frame.GsxFrozen, frame.ParkingBrake, frame.Touchdown };
        if (Array.Exists(values, value => double.IsNaN(value) || double.IsInfinity(value))) return;
        Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
            "{{\"latitude\":{0},\"longitude\":{1},\"agl\":{2},\"speed\":{3},\"forward\":{4},\"heading\":{5},\"vertical\":{6},\"onGround\":{7},\"pushback\":{8},\"parkingBrake\":{9},\"gsxFrozen\":{10},\"touchdown\":{11}}}",
            frame.Latitude, frame.Longitude, frame.Agl, frame.Speed, frame.Forward, frame.Heading, frame.Vertical,
            BooleanJson(frame.OnGround), BooleanJson(frame.Pushback != 0 || frame.GsxFrozen == 1 ? 1 : 0),
            BooleanJson(frame.ParkingBrake), BooleanJson(frame.GsxFrozen == 1 ? 1 : 0), frame.Touchdown));
    }

    private void ConfigureFacilities()
    {
        foreach (var field in new[] { "OPEN AIRPORT", "LATITUDE", "LONGITUDE",
            "OPEN TAXI_PARKING", "NAME", "SUFFIX", "NUMBER", "HEADING", "RADIUS",
            "BIAS_X", "BIAS_Z", "CLOSE TAXI_PARKING", "CLOSE AIRPORT" })
            sim.AddToFacilityDefinition(Request.Facility, field);
        sim.RegisterFacilityDataDefineStruct<Airport>(SIMCONNECT_FACILITY_DATA_TYPE.AIRPORT);
        sim.RegisterFacilityDataDefineStruct<Stand>(SIMCONNECT_FACILITY_DATA_TYPE.TAXI_PARKING);
        sim.OnRecvFacilityData += ReceiveFacility;
        sim.OnRecvFacilityDataEnd += FinishFacility;
    }

    private void ReadCommands()
    {
        string line;
        while ((line = Console.ReadLine()) != null)
            if (Regex.IsMatch(line, "^[A-Z]{4}$")) queue.Enqueue(line);
    }

    private void RequestQueuedAirport()
    {
        string airport;
        if (!queue.TryDequeue(out airport)) return;
        // Replace a request for the same airport if the simulator never answered it.
        var old = new List<uint>();
        foreach (var entry in facilities)
            if (entry.Value.Code == airport) old.Add(entry.Key);
        foreach (var id in old) facilities.Remove(id);
        var request = facilitySequence++;
        facilities[request] = new Facility { Code = airport };
        sim.RequestFacilityData(Request.Facility, (Request)request, airport, "");
    }

    private void ReceiveFacility(SimConnect sender, SIMCONNECT_RECV_FACILITY_DATA data)
    {
        Facility facility;
        if (!facilities.TryGetValue(data.UserRequestId, out facility) || data.Data.Length == 0) return;
        if (data.Data[0] is Airport) facility.Reference = (Airport)data.Data[0];
        else if (data.Data[0] is Stand && facility.Stands.Count < 4000) facility.Stands.Add((Stand)data.Data[0]);
    }

    private void FinishFacility(SimConnect sender, SIMCONNECT_RECV_FACILITY_DATA_END data)
    {
        Facility facility;
        if (!facilities.TryGetValue(data.RequestId, out facility)) return;
        facilities.Remove(data.RequestId);
        if (!facility.Reference.HasValue) return;
        var reference = facility.Reference.Value;
        var stands = new List<string>();
        foreach (var stand in facility.Stands)
        {
            if (!Finite(stand.Heading) || !Finite(stand.Radius) || !Finite(stand.X) || !Finite(stand.Z)) continue;
            stands.Add(string.Format(CultureInfo.InvariantCulture,
              "{{\"name\":{0},\"suffix\":{1},\"number\":{2},\"heading\":{3},\"radius\":{4},\"x\":{5},\"z\":{6}}}",
              stand.Name, stand.Suffix, stand.Number, stand.Heading, stand.Radius, stand.X, stand.Z));
        }
        if (!Finite(reference.Latitude) || !Finite(reference.Longitude)) return;
        Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
          "{{\"airport\":\"{0}\",\"latitude\":{1},\"longitude\":{2},\"stands\":[{3}]}}",
          facility.Code, reference.Latitude, reference.Longitude, string.Join(",", stands)));
    }

    private static bool Finite(double value) { return !double.IsNaN(value) && !double.IsInfinity(value); }

    private static string BooleanJson(double flag) { return flag == 0 ? "false" : "true"; }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == SimMessage && sim != null) sim.ReceiveMessage();
        else base.WndProc(ref message);
    }

    public void Dispose()
    {
        facilityTimer.Dispose();
        sim.Dispose();
        DestroyHandle();
    }

    [STAThread]
    private static int Main()
    {
        try
        {
            using (var reader = new SimReader()) Application.Run();
            return 0;
        }
        catch (COMException)
        {
            Console.Error.WriteLine("Could not read MSFS 2020 through SimConnect. Start the simulator and load your aircraft.");
            return 1;
        }
        catch (FileNotFoundException)
        {
            Console.Error.WriteLine("The Microsoft SimConnect runtime is unavailable.");
            return 1;
        }
    }
}
