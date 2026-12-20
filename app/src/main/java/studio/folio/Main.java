package studio.folio;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.OutputStream;
public class Main extends Activity {
 WebView view;
 ValueCallback<Uri[]> pending;
 String data;
 Uri photo;
 public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().setStatusBarColor(0xffefefed);
  getWindow().getDecorView().setSystemUiVisibility(8192);
  view=new WebView(this);
  setContentView(view);
  WebSettings settings=view.getSettings();
  settings.setJavaScriptEnabled(true);
  settings.setDomStorageEnabled(true);
  settings.setAllowFileAccess(false);
  settings.setAllowContentAccess(true);
  settings.setBlockNetworkLoads(true);
  view.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request){return true;}
  });
  view.setWebChromeClient(new WebChromeClient(){
   public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(pending!=null)pending.onReceiveValue(null);
    pending=cb;
    if(photo!=null){getContentResolver().delete(photo,null,null);photo=null;}
    if(p.isCaptureEnabled()){
     photo=Uri.parse("content://studio.folio.capture/"+java.util.UUID.randomUUID()+".jpg");
     Intent camera=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE)
       .putExtra(android.provider.MediaStore.EXTRA_OUTPUT,photo)
       .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
     camera.setClipData(android.content.ClipData.newRawUri("Scan",photo));
     try{startActivityForResult(camera,3);}
     catch(RuntimeException e){pending.onReceiveValue(null);pending=null;message("Camera unavailable. Choose a photo instead.");}
     return true;
    }
    String[] types=p.getAcceptTypes();
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
      .setType(types.length==1?types[0]:"*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==1);
    if(types.length>1)i.putExtra(Intent.EXTRA_MIME_TYPES,types);
    startActivityForResult(i,1);
    return true;
   }
  });
  view.addJavascriptInterface(this,"Device");
  view.loadUrl("file:///android_asset/index.html");
 }
 @JavascriptInterface public void save(String name,String bytes){
  runOnUiThread(()->{
   data=bytes;
   startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE,name),2);
  });
 }
 protected void onActivityResult(int code,int result,Intent i){
  super.onActivityResult(code,result,i);
  if(code==3 && pending!=null){
   revokeUriPermission(photo,3);
   pending.onReceiveValue(result==RESULT_OK?new Uri[]{photo}:null);
   pending=null;
  }
  if(code==1 && pending!=null){
   Uri[] files=null;
   if(result==RESULT_OK && i!=null){
    if(i.getClipData()!=null){
     files=new Uri[i.getClipData().getItemCount()];
     for(int j=0;j<files.length;j++)files[j]=i.getClipData().getItemAt(j).getUri();
    }else if(i.getData()!=null)files=new Uri[]{i.getData()};
   }
   pending.onReceiveValue(files);
   pending=null;
  }
  if(code==2 && data!=null){
   String encoded=data;
   data=null;
   if(result!=RESULT_OK || i==null)return;
   new Thread(()->{
    try(OutputStream out=getContentResolver().openOutputStream(i.getData(),"wt")){
     out.write(android.util.Base64.decode(encoded,0));
    }catch(Exception e){message("Save failed");return;}
    message("PDF saved");
   }).start();
  }
 }
 void message(String s){runOnUiThread(()->view.evaluateJavascript("toast('"+s+"')",null));}
 @JavascriptInterface public void releasePhoto(){
  runOnUiThread(()->{if(photo!=null && pending==null){getContentResolver().delete(photo,null,null);photo=null;}});
 }
 public void onBackPressed(){view.evaluateJavascript("back()",r->{if("false".equals(r))finish();});}
}
