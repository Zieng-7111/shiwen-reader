using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Threading.Tasks;
using System.Xml;
using System.Xml.Linq;
using Windows.Media.Ocr;
using Windows.Graphics.Imaging;
using Windows.Globalization;

namespace Shiwen {
sealed class Book : IDisposable {
    public string Name, Kind;
    public int Count;
    List<string> parts;
    Pdf pdf;
    public Book(string path) {
        var info = new FileInfo(path);
        if (!info.Exists || info.Length==0) throw new Exception("文件不存在或内容为空。请检查后重新选择。");
        if (info.Length>512L*1024*1024) throw new Exception("文件超过 512 MB，请拆分后再导入。");
        Name = info.Name;
        Kind = info.Extension.TrimStart('.').ToLowerInvariant();
        if (Kind=="pdf") {
            pdf = new Pdf(info.FullName);
            Count = pdf.Count;
            return;
        }
        if (Kind!="docx" && Kind!="doc" && Kind!="txt") throw new Exception("支持 Word（.docx、.doc）、PDF 和 TXT 文件。");
        if(info.Length>80L*1024*1024) throw new Exception("Word 或文本文件过大，请拆分后再导入。");
        byte[] sig=new byte[4];
        using(var f = new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite)) f.Read(sig,0,4);
        string text;
        if(Kind=="txt") text = ReadTxt(path);
        else if(sig[0]==0x50 && sig[1]==0x4b) text=ReadDocx(path);
        else if(sig[0]==0xd0 && sig[1]==0xcf && Kind=="doc") text=OldWord.Read(path);
        else throw new Exception("无法识别这个 Word 文件。请解除加密，或在 Word 中另存为 .docx 后导入。");
        if(text.Length>10000000) throw new Exception("文档文字过多，请分为较小的文件。");
        parts = Split(text);
        if(parts.Count==0) throw new Exception("未读到 Word 或文本正文。纯图片的 Word 可先另存为 PDF，再导入识别。");
        Count = parts.Count;
    }
    static string ReadTxt(string path) {
        try { return File.ReadAllText(path,new UTF8Encoding(false,true)); }
        catch(DecoderFallbackException) { return File.ReadAllText(path,Encoding.GetEncoding(54936)); }
    }
    static List<string> Split(string raw) {
        var list=new List<string>(); var b=new StringBuilder();
        foreach(string line in Regex.Split(raw,@"[\r\n\f]+")) {
            string p=line.Trim();
            if(p.Length==0)continue;
            while(p.Length>5500) {
                int i=p.LastIndexOfAny("。！？；」”".ToCharArray(),5000,1450);
                i=i<0?5000:i+1;
                if(Char.IsHighSurrogate(p[i-1]))i--;
                if(b.Length>0){list.Add(b.ToString().Trim());b.Clear();}
                list.Add(p.Substring(0,i));p=p.Substring(i);
            }
            if(b.Length>0 && b.Length+p.Length>5500){list.Add(b.ToString().Trim());b.Clear();}
            b.AppendLine(p);
        }
        if(b.Length>0)list.Add(b.ToString().Trim());
        return list;
    }
    static string ReadDocx(string path) {
        using(var f=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite))
        using(var z=new ZipArchive(f,ZipArchiveMode.Read)) {
            var entry=z.GetEntry("word/document.xml");
            if(entry==null)throw new Exception("文档缺少 Word 正文，请重新导出 .docx。");
            if(entry.Length>80L*1024*1024)throw new Exception("正文数据过大，请分段导入。");
            var settings=new XmlReaderSettings { DtdProcessing=DtdProcessing.Prohibit, XmlResolver=null, MaxCharactersInDocument=80000000 };
            var b=new StringBuilder();
            using(var stream=entry.Open())
            using(var xr=XmlReader.Create(stream,settings)) {
                var x=XDocument.Load(xr);
                XNamespace w=x.Root.Name.Namespace;
                foreach(var n in x.Descendants()) {
                    if(n.Name==w+"p")b.AppendLine();
                    else if(n.Name==w+"t")b.Append(n.Value);
                    else if(n.Name==w+"br" || n.Name==w+"cr")b.AppendLine();
                    else if(n.Name==w+"tab")b.Append("　");
                }
            }
            return b.ToString();
        }
    }
    public async Task<object> Page(int page,bool forceOcr) {
        if(page<1 || page>Count) throw new Exception("页码超出范围。");
        string text; string notice=""; bool ocr=false;
        if(pdf!=null) {
            var res=await pdf.Read(page-1,forceOcr);
            text=res.Item1; ocr=res.Item2;
            if(ocr)notice=text.Length==0?"本页没有识别出文字，可能是空白页或图像不清晰。":"本页由系统 OCR 识别，请核对易混字。";
        } else text=parts[page-1];
        return new {name=Name,kind=Kind,pages=Count,page=page,text=text,ocr=ocr,notice=notice,manualOcr=forceOcr};
    }
    public void Dispose(){if(pdf!=null)pdf.Dispose();}
}

// Word 97–2003 compound documents. Only the main plain-text stream is decoded.
static class OldWord {
    [ComImport,Guid("0000000B-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Storage {
        void CreateStream();
        void OpenStream([MarshalAs(UnmanagedType.LPWStr)] string name,IntPtr reserved,uint mode,uint r,out IStream s);
    }
    [DllImport("ole32.dll",CharSet=CharSet.Unicode)]
    static extern int StgOpenStorage(string path,IntPtr priority,uint mode,IntPtr exclude,uint reserved,out Storage storage);
    static byte[] Stream(Storage st,string name) {
        IStream s;
        st.OpenStream(name,IntPtr.Zero,0x10,0,out s);
        try {
            System.Runtime.InteropServices.ComTypes.STATSTG stat;
            s.Stat(out stat,1);
            if(stat.cbSize>100000000) throw new InvalidDataException();
            var raw=new byte[(int)stat.cbSize]; s.Read(raw,raw.Length,IntPtr.Zero);return raw;
        }finally{Marshal.ReleaseComObject(s);}
    }
    public static string Read(string path) {
        Storage root=null;
        try {
            Marshal.ThrowExceptionForHR(StgOpenStorage(path,IntPtr.Zero,0x20,IntPtr.Zero,0,out root));
            var w=Stream(root,"WordDocument"); int flags=BitConverter.ToUInt16(w,10);
            if((flags&0x8100)!=0 || BitConverter.ToUInt16(w,2)<193)throw new InvalidDataException();
            var t=Stream(root,(flags&512)!=0?"1Table":"0Table");
            int end=BitConverter.ToInt32(w,76);
            int pos=BitConverter.ToInt32(w,418);
            while(t[pos]==1)pos=checked(pos+3+BitConverter.ToUInt16(t,pos+1));
            if(t[pos]!=2)throw new InvalidDataException();
            int pieces=(BitConverter.ToInt32(t,pos+1)-4)/12; pos+=5;
            if(pieces<1 || pieces>1000000 || end<0 || end>10000000)throw new InvalidDataException();
            var b=new StringBuilder();
            for(int i=0;i<pieces;i++) {
                int start=BitConverter.ToInt32(t,pos+4*i);
                if(start>=end)break;
                int n=Math.Min(end,BitConverter.ToInt32(t,pos+4*i+4))-start;
                int fc=BitConverter.ToInt32(t,pos+4*(pieces+1)+8*i+2);
                if(n<0 || n>end-b.Length)throw new InvalidDataException();
                if((fc&0x40000000)!=0)b.Append(Encoding.GetEncoding(1252).GetString(w,(fc&0x3fffffff)/2,n));
                else b.Append(Encoding.Unicode.GetString(w,fc,2*n));
            }
            string plain=Regex.Replace(b.ToString(),@"\x13[^\x13\x14\x15]*[\x14\x15]","");
            return Regex.Replace(plain.Replace('\a','\n').Replace('\v','\n'),@"[\x00-\x08\x0e-\x1f]","");
        } catch { throw new Exception("此 .doc 文件可能已加密或版本较早，请用 Word 另存为 .docx 后导入。"); }
        finally {if(root!=null)Marshal.ReleaseComObject(root);}
    }
}
sealed class Pdf : IDisposable {
    const string D="pdfium.dll";
    [DllImport(D)] static extern void FPDF_InitLibrary();
    [DllImport(D)] static extern IntPtr FPDF_LoadDocument(byte[] path,IntPtr password);
    [DllImport(D)] static extern uint FPDF_GetLastError();
    [DllImport(D)] static extern void FPDF_CloseDocument(IntPtr doc);
    [DllImport(D)] static extern int FPDF_GetPageCount(IntPtr doc);
    [DllImport(D)] static extern IntPtr FPDF_LoadPage(IntPtr doc,int index);
    [DllImport(D)] static extern void FPDF_ClosePage(IntPtr page);
    [DllImport(D)] static extern float FPDF_GetPageWidthF(IntPtr page);
    [DllImport(D)] static extern float FPDF_GetPageHeightF(IntPtr page);
    [DllImport(D)] static extern IntPtr FPDFText_LoadPage(IntPtr page);
    [DllImport(D)] static extern void FPDFText_ClosePage(IntPtr tp);
    [DllImport(D)] static extern int FPDFText_CountChars(IntPtr tp);
    [DllImport(D)] static extern int FPDFText_GetText(IntPtr tp,int start,int count,[Out]byte[] result);
    [DllImport(D)] static extern IntPtr FPDFBitmap_Create(int w,int h,int alpha);
    [DllImport(D)] static extern int FPDFBitmap_FillRect(IntPtr bmp,int left,int top,int w,int h,uint color);
    [DllImport(D)] static extern void FPDF_RenderPageBitmap(IntPtr bmp,IntPtr page,int x,int y,int w,int h,int rot,int flags);
    [DllImport(D)] static extern IntPtr FPDFBitmap_GetBuffer(IntPtr bmp);
    [DllImport(D)] static extern void FPDFBitmap_Destroy(IntPtr bmp);
    IntPtr doc;
    public int Count;
    static Pdf(){ FPDF_InitLibrary(); }
    public Pdf(string file) {
        doc=FPDF_LoadDocument(Encoding.UTF8.GetBytes(file+"\0"),IntPtr.Zero);
        if(doc==IntPtr.Zero)throw new Exception(FPDF_GetLastError()==4?"PDF 有密码，请解除密码后再导入。":"无法打开 PDF，请检查文件是否完整。");
        Count=FPDF_GetPageCount(doc);
        if(Count<1){ Dispose();throw new Exception("这份 PDF 没有页面。");}
    }
    public void Dispose(){if(doc!=IntPtr.Zero){FPDF_CloseDocument(doc);doc=IntPtr.Zero;}}
    static string Tidy(string raw) {
        var text=Regex.Replace(raw,@"[\x00-\x08\x0b-\x1f-[\r]]","").Trim();
        text=Regex.Replace(text,@"(?<=[\u3000-\u9fff\uf900-\uffef])[ \t]+(?=[\u3000-\u9fff\uf900-\uffef])","");
        var b=new StringBuilder(); string prev="";
        foreach(string line in Regex.Split(text,@"[\r\n]+")) {
            string l=line.Trim(); if(l.Length==0)continue;
            if(prev.Length>0 && (prev.Length<15 || "。！？：”」』；".Contains(prev[prev.Length-1]) || line.StartsWith("　") || line.StartsWith("  "))) b.Append('\n');
            else if(prev.Length>0 && prev[prev.Length-1]<128 && l[0]<128)b.Append(' ');
            b.Append(l);prev=l;
        }
        return b.ToString();
    }
    static string Extract(IntPtr page) {
        var tp=FPDFText_LoadPage(page);
        if(tp==IntPtr.Zero)return "";
        try {
            int n=FPDFText_CountChars(tp);
            if(n<=0)return "";
            if(n>1000000)throw new Exception("本页文字量过大，请拆分 PDF 后再试。");
            var bytes=new byte[2*(n+1)]; int actual=FPDFText_GetText(tp,0,n,bytes);
            return actual<=1?"":Tidy(Encoding.Unicode.GetString(bytes,0,(actual-1)*2));
        } finally{FPDFText_ClosePage(tp);}
    }
    static async Task<string> Recognize(IntPtr page) {
        var engine=OcrEngine.TryCreateFromLanguage(new Language("zh-Hans-CN")) ?? OcrEngine.TryCreateFromUserProfileLanguages();
        if(engine==null)throw new Exception("需要在 Windows 语言设置中安装中文光学字符识别（OCR）组件。");
        double width=FPDF_GetPageWidthF(page),height=FPDF_GetPageHeightF(page);
        if(!(width>0 && height>0))return "";
        double zoom=Math.Min(2900,OcrEngine.MaxImageDimension)/Math.Max(width,height);
        int w=Math.Max(1,(int)(width*zoom)),h=Math.Max(1,(int)(height*zoom));
        var bmp=FPDFBitmap_Create(w,h,1);
        if(bmp==IntPtr.Zero)throw new Exception("本页图像过大，无法识别。");
        var pixels=new byte[w*h*4];
        try {
            FPDFBitmap_FillRect(bmp,0,0,w,h,0xffffffff);
            FPDF_RenderPageBitmap(bmp,page,0,0,w,h,0,1);
            Marshal.Copy(FPDFBitmap_GetBuffer(bmp),pixels,0,pixels.Length);
        }finally{FPDFBitmap_Destroy(bmp);}
        using(var image=SoftwareBitmap.CreateCopyFromBuffer(pixels.AsBuffer(),BitmapPixelFormat.Bgra8,w,h,BitmapAlphaMode.Ignore)) {
            var result=await engine.RecognizeAsync(image);
            return Tidy(String.Join("\n",result.Lines.Select(l=>l.Text)));
        }
    }
    public async Task<Tuple<string,bool>> Read(int index,bool force) {
        var page=FPDF_LoadPage(doc,index);
        if(page==IntPtr.Zero)throw new Exception("此页损坏，无法读取。");
        try {
            string text=force?"":Extract(page);
            bool scan=force || !Regex.IsMatch(text,@"[\p{L}]") || text.Count(c=> c=='\ufffd' || (c>='\ue000' && c<='\uf8ff'))>text.Length/5;
            if(scan) {
                try {
                    string ocr=await Recognize(page);
                    if(ocr.Length>0 || text.Length==0 || force) return Tuple.Create(ocr,true);
                } catch {
                    if(text.Length==0||force)throw new Exception("无法识别本页。请确认 Windows 已安装中文 OCR 组件，或使用带文字层的 PDF。");
                }
            }
            return Tuple.Create(text,false);
        }finally{FPDF_ClosePage(page);}
    }
}
}
