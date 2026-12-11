package jp.farm.hiroba;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Base64;
import java.security.MessageDigest;
import java.security.SecureRandom;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

final class FarmKiosk {
    private final Activity activity;
    private final DevicePolicyManager policy;
    private final ComponentName receiver;
    private final SharedPreferences prefs;
    FarmKiosk(Activity activity) {
        this.activity=activity;
        policy=(DevicePolicyManager)activity.getSystemService(Context.DEVICE_POLICY_SERVICE);
        receiver=new ComponentName(activity,FarmAdminReceiver.class);
        prefs=activity.getSharedPreferences("farm_kiosk",Context.MODE_PRIVATE);
    }
    boolean owner(){return policy!=null&&policy.isDeviceOwnerApp(activity.getPackageName());}
    boolean locked(){ActivityManager m=(ActivityManager)activity.getSystemService(Context.ACTIVITY_SERVICE);return m!=null&&m.getLockTaskModeState()==ActivityManager.LOCK_TASK_MODE_LOCKED;}
    boolean hasPin(){return prefs.contains("pin_hash")&&prefs.contains("pin_salt");}
    boolean wanted(){return prefs.getBoolean("enabled",false);}
    private byte[] hash(String pin,byte[] salt)throws Exception{
        PBEKeySpec spec=new PBEKeySpec(pin.toCharArray(),salt,60000,256);
        try{return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(spec).getEncoded();}
        finally{spec.clearPassword();}
    }
    void setPin(String pin)throws Exception{
        if(!pin.matches("[0-9]{6,12}"))throw new IllegalArgumentException("PIN");
        byte[] salt=new byte[16];new SecureRandom().nextBytes(salt);
        if(!prefs.edit().putString("pin_salt",Base64.encodeToString(salt,Base64.NO_WRAP))
            .putString("pin_hash",Base64.encodeToString(hash(pin,salt),Base64.NO_WRAP))
            .remove("failures").remove("until").commit())throw new IllegalStateException("save");
    }
    long waitSeconds(){return Math.max(0,(prefs.getLong("until",0)-System.currentTimeMillis()+999)/1000);}
    boolean verify(String pin){
        if(!hasPin()||waitSeconds()>0)return false;
        try{
            boolean ok=MessageDigest.isEqual(hash(pin,Base64.decode(prefs.getString("pin_salt",""),Base64.DEFAULT)),
                Base64.decode(prefs.getString("pin_hash",""),Base64.DEFAULT));
            if(ok){prefs.edit().remove("failures").remove("until").apply();return true;}
        }catch(Exception ignored){}
        int n=prefs.getInt("failures",0)+1;
        SharedPreferences.Editor e=prefs.edit().putInt("failures",n);
        if(n>=5)e.putInt("failures",0).putLong("until",System.currentTimeMillis()+30000);
        e.apply();return false;
    }
    void enter(){
        if(!owner()||!hasPin())throw new IllegalStateException("owner/PIN required");
        policy.setLockTaskPackages(receiver,new String[]{activity.getPackageName()});
        if(Build.VERSION.SDK_INT>=28)policy.setLockTaskFeatures(receiver,DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS);
        if(!policy.isLockTaskPermitted(activity.getPackageName()))throw new IllegalStateException("not permitted");
        if(!locked())activity.startLockTask();
        if(!locked())throw new IllegalStateException("not locked");
        if(!prefs.edit().putBoolean("enabled",true).commit())throw new IllegalStateException("save");
    }
    void exit(){
        if(locked())activity.stopLockTask();
        if(locked())throw new IllegalStateException("still locked");
        if(!prefs.edit().putBoolean("enabled",false).commit())throw new IllegalStateException("save");
    }
    @SuppressWarnings("deprecation")
    void releaseOwner(){
        exit();
        if(owner()){
            policy.setLockTaskPackages(receiver,new String[0]);
            policy.clearDeviceOwnerApp(activity.getPackageName());
        }
    }
}
