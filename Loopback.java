import com.amazonaws.services.dynamodbv2.local.main.ServerRunner;
import org.eclipse.jetty.server.Server;
import org.eclipse.jetty.server.ServerConnector;

class Loopback {
    public static void main(String[] args) throws Exception {
        var db = ServerRunner.createServerFromCommandLineArgs(new String[]{
            "-sharedDb","-dbPath",".","-port","8000","-disableTelemetry","-cors","http://127.0.0.1:8000"});
        var field = db.getClass().getDeclaredField("server");
        field.setAccessible(true);
        var server = (Server)field.get(db);
        if (server.getConnectors().length == 0) throw new IllegalStateException();
        for (var connector : server.getConnectors())
            ((ServerConnector)connector).setHost("127.0.0.1");
        db.start();
        db.join();
    }
}
