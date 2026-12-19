using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Shiwen {
static partial class Translator {
    public sealed class Config {
        public string url{get;set;}
        public string model{get;set;}
        public string key{get;set;}
    }
    static string PathToConfig {get{return Path.Combine(App.Home,"api.bin");}}
    static JavaScriptSerializer Json(){return new JavaScriptSerializer();}
    public static Config Load(){
        if(!File.Exists(PathToConfig))return null;
        try{return Json().Deserialize<Config>(utf8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(PathToConfig),null,DataProtectionScope.CurrentUser)));}
        catch{return new Config{url="",model="",key=""};}
    }
    public static object Public(Config c){
        return c==null?null:new {url=c.url,model=c.model,hasKey=!String.IsNullOrEmpty(c.key)};
    }
    public static Config Save(string url,string model,string key,bool reset,Config old){
        if(reset){File.Delete(PathToConfig);return null;}
        Uri u;
        url=url.Trim().TrimEnd('/');model=model.Trim();key=key.Trim();
        if(!Uri.TryCreate(url,UriKind.Absolute,out u)||u.UserInfo!=""||u.Query!=""||u.Fragment!=""||
          !(u.Scheme=="https"||(u.Scheme=="http"&&u.IsLoopback)))throw new Exception("请填写 HTTPS 地址。本机服务可使用 http://localhost 或 127.0.0.1。");
        if(model.Length==0)throw new Exception("请填写模型名。");
        if(key==""&&old!=null&&old.url==url)key=old.key;
        if(key==""&&!u.IsLoopback)throw new Exception("请填写 API Key。更换地址后须重新输入。");
        var c=new Config{url=url,model=model,key=key};
        var data=ProtectedData.Protect(utf8.GetBytes(Json().Serialize(c)),null,DataProtectionScope.CurrentUser);
        File.WriteAllBytes(PathToConfig,data);
        return c;
    }
    public static async Task<object> Api(Config c,string text,string context,CancellationToken ct){
        if(String.IsNullOrEmpty(c.url))throw new Exception("无法读取本机 API 配置，请在设置里重新填写。");
        if(text.Length>3000||context.Length>380)throw new Exception("请缩短选文。");
        string url=c.url.EndsWith("/chat/completions",StringComparison.OrdinalIgnoreCase)?c.url:c.url+"/chat/completions";
        var js=Json();
        var body=js.Serialize(new {model=c.model,stream=false,messages=new[]{
            new {role="system",content=instructions+"\n只返回符合以下结构的 JSON 对象，不使用代码块。\n"+schema},
            new {role="user",content=js.Serialize(new {选文=text,参考上下文=context})}}});
        using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseProxy=!new Uri(url).IsLoopback})){
            if(c.key!="")client.DefaultRequestHeaders.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",c.key);
            using(var r=await client.PostAsync(url,new StringContent(body,utf8,"application/json"),ct)){
                if(!r.IsSuccessStatusCode)throw new Exception("API 请求失败（HTTP "+(int)r.StatusCode+"），请检查地址、密钥、模型名及额度。");
                try{
                    var data=js.Deserialize<Reply>(await r.Content.ReadAsStringAsync()).choices[0].message.content;
                    int start=data.IndexOf('{'),end=data.LastIndexOf('}');
                    var a=js.Deserialize<Answer>(data.Substring(start,end-start+1));
                    if(String.IsNullOrWhiteSpace(a.translation))throw new InvalidDataException();
                    return new {translation=a.translation,words=a.words??new Word[0],provider=c.model};
                }catch{throw new Exception("API 未返回有效译文，请确认模型支持 Chat Completions 和 JSON 输出。");}
            }
        }
    }
    public class Reply{public Choice[] choices{get;set;}}
    public class Choice{public Msg message{get;set;}}
    public class Msg{public string content{get;set;}}
}
}
