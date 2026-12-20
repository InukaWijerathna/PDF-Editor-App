package studio.folio;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

public class Capture extends ContentProvider {
 public boolean onCreate(){return true;}
 private File file(Uri uri){
  if(!uri.getPath().matches("/[0-9a-f-]{36}\\.jpg"))throw new SecurityException();
  return new File(getContext().getCacheDir(),uri.getLastPathSegment());
 }
 public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
  return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.parseMode(mode));
 }
 public String getType(Uri uri){return "image/jpeg";}
 public Cursor query(Uri uri,String[] cols,String s,String[] args,String order){
  File f=file(uri);
  if(cols==null)cols=new String[]{"_display_name","_size"};
  MatrixCursor cursor=new MatrixCursor(cols);
  MatrixCursor.RowBuilder row=cursor.newRow();
  for(String c:cols)row.add("_display_name".equals(c)?f.getName():"_size".equals(c)?Long.valueOf(f.length()):null);
  return cursor;
 }
 public int delete(Uri u,String s,String[] a){return file(u).delete()?1:0;}
 public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
 public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}
