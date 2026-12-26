param([int] $AppProcess, [string] $FilePath)
# Only interact with the test app's Windows common dialog and its filename field.
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public class StudioPicker {
  delegate bool Visit(IntPtr window, IntPtr param);
  [DllImport("user32")] static extern bool EnumWindows(Visit callback, IntPtr data);
  [DllImport("user32")] static extern bool EnumChildWindows(IntPtr parent, Visit callback, IntPtr data);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr window, out int pid);
  [DllImport("user32")] static extern int GetDlgCtrlID(IntPtr window);
  [DllImport("user32")] static extern IntPtr GetParent(IntPtr window);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32")] static extern bool IsWindowEnabled(IntPtr window);
  [DllImport("user32",CharSet=CharSet.Unicode,EntryPoint="SendMessageW")] static extern IntPtr ReadText(IntPtr window,uint msg,IntPtr count,StringBuilder text);
  [DllImport("user32",CharSet=CharSet.Unicode,EntryPoint="SendMessageW")] static extern IntPtr ReplaceText(IntPtr window,uint msg,IntPtr undo,string text);
  [DllImport("user32", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int count);
  [DllImport("user32", CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr w, IntPtr value);
  [DllImport("user32")] static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
  static string Kind(IntPtr window) {
    var text=new StringBuilder(100);
    GetClassName(window,text,100);
    return text.ToString();
  }
  public static bool Choose(int process, string path) {
    bool accepted=false;
    EnumWindows((dialog,unused)=>{
      int pid;
      GetWindowThreadProcessId(dialog,out pid);
      if(pid!=process || Kind(dialog)!="#32770" || !IsWindowVisible(dialog))return true;
      IntPtr edit=IntPtr.Zero,ok=IntPtr.Zero;
      EnumChildWindows(dialog,(child,p)=>{
        int id=GetDlgCtrlID(child);
        if(!IsWindowVisible(child) || !IsWindowEnabled(child))return true;
        if(Kind(child)=="Edit" && Kind(GetParent(child))=="ComboBox"){
          var text=new StringBuilder(512);
          ReadText(child,13,(IntPtr)512,text);
          if(text.ToString()=="Double.flow" || text.ToString()=="Double" || text.ToString()==path || text.Length==0)edit=child;
        }
        if(id==1 && Kind(child)=="Button")ok=child;
        return true;
      },IntPtr.Zero);
      if(edit!=IntPtr.Zero && ok!=IntPtr.Zero){
        // Select the whole filename and insert the path in one edit. Queued
        // character messages can race Explorer's filename completion.
        SendMessage(edit,0xB1,IntPtr.Zero,(IntPtr)(-1));
        ReplaceText(edit,0xC2,IntPtr.Zero,path);
        System.Threading.Thread.Sleep(200);
        var text=new StringBuilder(512);
        ReadText(edit,13,(IntPtr)512,text);
        if(text.ToString()==path)accepted=PostMessage(ok,245,IntPtr.Zero,IntPtr.Zero);
      }
      return !accepted;
    },IntPtr.Zero);
    return accepted;
  }
}
'@
$timer = [Diagnostics.Stopwatch]::StartNew()
while ($timer.Elapsed.TotalSeconds -lt 10) {
    if ([StudioPicker]::Choose($AppProcess,$FilePath)) { exit 0 }
    Start-Sleep -Milliseconds 150
}
throw 'File picker unavailable'
