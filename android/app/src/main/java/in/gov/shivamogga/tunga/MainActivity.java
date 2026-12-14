package in.gov.shivamogga.tunga;

import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String ACCESS_LOCAL_NETWORK_PERMISSION =
        "android.permission.ACCESS_LOCAL_NETWORK";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TungaKeystorePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (
            Build.VERSION.SDK_INT >= 36 &&
            ContextCompat.checkSelfPermission(this, ACCESS_LOCAL_NETWORK_PERMISSION) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(new String[] { ACCESS_LOCAL_NETWORK_PERMISSION }, 9001);
        }
    }
}
