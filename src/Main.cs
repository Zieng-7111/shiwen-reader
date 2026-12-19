using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly:AssemblyTitle("拾文 · 文言文划译")]
[assembly:AssemblyDescription("导入 Word 和 PDF，划选原文，阅读白话译文与字词注解")]
[assembly:AssemblyVersion("1.2.0.0")]
namespace Shiwen {
static class App {
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr LoadLibraryEx(string file,IntPtr r,uint flags);
    [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
    internal static string Home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShiwenReader");
    internal static string Lib;
    static Assembly asm=Assembly.GetExecutingAssembly();
    public static string Resource(string name) {
        using(var s=new StreamReader(asm.GetManifestResourceStream(name),Encoding.UTF8))return s.ReadToEnd();
    }
    [STAThread]
    static void Main(string[] args) {
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch{}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            Lib=Path.Combine(Home,"lib-v1");
            Directory.CreateDirectory(Lib);
            using(var zip=new ZipArchive(asm.GetManifestResourceStream("native.zip"),ZipArchiveMode.Read)) {
                foreach(var item in zip.Entries) {
                    if(string.IsNullOrWhiteSpace(item.Name))continue;
                    var dest=Path.Combine(Lib,item.Name);
                    if(!File.Exists(dest) || new FileInfo(dest).Length!=item.Length) {
                        var temp=dest+"."+Guid.NewGuid().ToString("N");
                        using(var src=item.Open())using(var fs=new FileStream(temp,FileMode.CreateNew,FileAccess.Write))src.CopyTo(fs);
                        try{if(File.Exists(dest))File.Replace(temp,dest,null);else File.Move(temp,dest);}
                        catch(IOException){if(!File.Exists(dest)||new FileInfo(dest).Length!=item.Length)throw;File.Delete(temp);}
                    }
                }
            }
            AppDomain.CurrentDomain.AssemblyResolve+=(o,e)=>{
                string name=new AssemblyName(e.Name).Name;
                if(name=="Microsoft.Web.WebView2.Core"||name=="Microsoft.Web.WebView2.WinForms")
                    return Assembly.LoadFrom(Path.Combine(Lib,name+".dll"));
                return null;
            };
            if(LoadLibraryEx(Path.Combine(Lib,"pdfium.dll"),IntPtr.Zero,0x900)==IntPtr.Zero)
                throw new Exception("无法加载 PDF 阅读组件。请重新打开应用。");
            Launch(args);
        } catch(Exception e) { Failure(e); }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Launch(string[] args) {Application.Run(new Reader(args));}
    public static void Failure(Exception e) {
        MessageBox.Show("拾文启动遇到问题，请确认已安装 Microsoft Edge WebView2 运行时。\n\n"+e.Message,"拾文",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
}

partial class Reader : Form {
    WebView2 view;
    Book current;
    string initial;
    bool busy=false,closing=false;
    int rev;
    Translator.Config api=Translator.Load(); CancellationTokenSource request;
    JavaScriptSerializer js=new JavaScriptSerializer { MaxJsonLength=12000000,RecursionLimit=30 };
    string store=Path.Combine(App.Home,"reader.json");
    public Reader(string[] args) {
        Text="拾文  ·  文言文划译";
        BackColor=Color.FromArgb(246,244,239);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        var area=Screen.PrimaryScreen.WorkingArea;
        float factor;using(var g=CreateGraphics())factor=g.DpiX/96f;
        MinimumSize=new Size(Math.Min(area.Width,(int)(780*factor)),Math.Min(area.Height,(int)(570*factor)));
        Size=new Size(Math.Min((int)(1300*factor),(int)(area.Width*.94)),Math.Min((int)(875*factor),(int)(area.Height*.94)));
        if(area.Width/factor<1210||area.Height/factor<795)WindowState=FormWindowState.Maximized;
        initial=args.Length==1 && File.Exists(args[0])?Path.GetFullPath(args[0]):null;
        view=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor };
        Controls.Add(view);
        Shown+=Start;
        FormClosing+=(s,e)=>{closing=true;Stop();if(!busy && current!=null)current.Dispose();};
    }
    async void Start(object sender,EventArgs ev) {
        try {
            CoreWebView2Environment.SetLoaderDllFolderPath(App.Lib);
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(App.Home,"WebView"));
            await view.EnsureCoreWebView2Async(env);
            var web=view.CoreWebView2;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsStatusBarEnabled=false;
            web.Settings.IsZoomControlEnabled=false;
            web.Settings.AreHostObjectsAllowed=false;
            web.Settings.IsGeneralAutofillEnabled=false;
            web.Settings.IsPasswordAutosaveEnabled=false;
            web.NewWindowRequested+=(s,e)=>e.Handled=true;
            bool first=true;
            web.NavigationStarting+=(s,e)=>{
                bool internalPage=e.Uri=="about:blank" || e.Uri.StartsWith("data:text/html",StringComparison.OrdinalIgnoreCase);
                if(!first || !internalPage)e.Cancel=true;
                else first=false;
            };
            web.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            web.WebMessageReceived+=Message;
            string html=App.Resource("page.html");
            web.NavigateToString(html);
        }catch(Exception ex){App.Failure(ex);Close();}
    }
    void Send(string tag,object value) {
        if(!closing && !view.IsDisposed)view.CoreWebView2.PostWebMessageAsJson(js.Serialize(new{tag=tag,data=value}));
    }
    void Toast(string s){Send("toast",s);}
    void Stop(){rev++;if(request!=null){request.Cancel();request=null;}}
    async Task Translate(string text,string context,int id) {
        Stop();
        var owner=rev;
        using(var cts=new CancellationTokenSource()) {
            request=cts;
            try {
                var result=api!=null?await Translator.Api(api,text,context,cts.Token):await Task.Run(()=>Translator.Run(text,context,Path.Combine(App.Home,"Translator"),cts.Token));
                if(owner==rev)Send("result",new{id=id,result=result});
            }catch(Exception ex) {
                if(owner==rev)Send("error",new{id=id,message=ex.GetType()==typeof(Exception)?ex.Message:"翻译暂时不可用，请检查翻译服务和网络后重试。"});
            }finally{if(owner==rev)request=null;}
        }
    }
    async Task LoadPage(string path,int number,bool ocr) {
        if(busy || (path==null && current==null))return;
        busy=true;
        Send("loading",ocr?"正在识别本页文字…":"正在读取文档…");
        Book next=null;
        try {
            next=path!=null?await Task.Run(()=>new Book(path)):current;
            object page=await Task.Run(()=>next.Page(number,ocr));
            if(path!=null) {
                if(current!=null)current.Dispose();
                current=next;
            }
            Stop();
            Send("page",page);
        }catch(Exception ex) {
            if(next!=null&&next!=current)next.Dispose();
            Send("failed",ex.GetType()==typeof(Exception)?ex.Message:"无法读取这份文件，请检查文件格式、权限和加密状态。");
        }finally{busy=false;}
    }
    static string Value(Dictionary<string,object> d,string name) {
        return d.ContainsKey(name)?Convert.ToString(d[name]):"";
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
        if(closing)return;
        try {
            var d=js.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            switch(Value(d,"action")) {
                case "ready":
                    string prefs=null;
                    try { if(File.Exists(store)&&new FileInfo(store).Length<8000000)prefs=File.ReadAllText(store); }catch{}
                    Send("init",new{prefs=prefs,api=Translator.Public(api),available=Translator.Find()!=null});
                    if(initial!=null){string path=initial;initial=null;await LoadPage(path,1,false);}
                    break;
                                case "configure":
                    try{
                        var updated=Translator.Save(Value(d,"url"),Value(d,"model"),Value(d,"key"),Convert.ToBoolean(d["reset"]),api);
                        Stop();api=updated;Send("configured",Translator.Public(api));
                    }catch(Exception err){Send("configError",err.GetType()==typeof(Exception)?err.Message:"无法保存设置，请检查本机权限。");}
                    break; case "open":
                    if(busy)break;
                    using(var picker=new OpenFileDialog{Title="选择要阅读的文档",Filter="支持的文档|*.docx;*.doc;*.pdf;*.txt|Word 文档|*.docx;*.doc|PDF 文档|*.pdf|纯文本|*.txt",Multiselect=false,RestoreDirectory=true}) {
                        if(picker.ShowDialog(this)==DialogResult.OK)await LoadPage(picker.FileName,1,false);
                    }
                    break;
                case "drop":
                    if(e.AdditionalObjects!=null && e.AdditionalObjects.Count>0 && e.AdditionalObjects[0] is CoreWebView2File)
                        await LoadPage(((CoreWebView2File)e.AdditionalObjects[0]).Path,1,false);
                    else Toast("请点击“导入文档”选择文件。");
                    break;
                case "page":await LoadPage(null,Convert.ToInt32(d["page"]),Convert.ToBoolean(d["ocr"]));break;
                case "sample":
                    if(!busy&&current!=null){current.Dispose();current=null;}Stop();break;
                case "translate": await Translate(Value(d,"text"),Value(d,"context"),Convert.ToInt32(d["id"]));break;
                case "cancel":Stop();break;
                case "readPaste": Send("pasteText",Clipboard.GetText());break; case "copy":
                    string content=Value(d,"text");
                    if(!string.IsNullOrEmpty(content)) {
                        Clipboard.SetDataObject(content,true,5,30);Toast("已复制到剪贴板");
                    }
                    break;
                case "save":
                    try {
                        string raw=Value(d,"prefs"); if(Encoding.UTF8.GetByteCount(raw)>=7900000)throw new Exception();
                        var tmp=store+Guid.NewGuid().ToString("N");
                        File.WriteAllText(tmp,raw,Encoding.UTF8);
                        if(File.Exists(store))File.Replace(tmp,store,null);else File.Move(tmp,store);
                    }catch{Toast("本机保存失败，请检查磁盘空间或减少收藏。");}
                    break;
                case "licenses":
                    string lic=Path.Combine(App.Lib,"Notices.txt");
                    if(File.Exists(lic))System.Diagnostics.Process.Start(Path.Combine(Environment.SystemDirectory,"notepad.exe"),"\""+lic+"\"");
                    break;
            }
        }catch(Exception){Toast("操作没有完成，请重新尝试。");}
    }
}
}


