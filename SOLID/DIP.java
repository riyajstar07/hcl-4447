
package SOLID;

interface Notifier {

    void send(String message);
}

class EmailNotifier implements Notifier {

    public void send(String message) {
        System.out.println("Email: " + message);
    }
}

class FakeNotifier implements Notifier {

    public void send(String message) {
        System.out.println("Fake Notification: " + message);
    }
}


class UserService {

    private final Notifier notifier;


    public UserService(Notifier notifier) {
        this.notifier = notifier;
    }

    public void register() {

        System.out.println("User Registered");

        notifier.send("Welcome User!");
    }
}


public class DIP {

    public static void main(String[] args) {
        Notifier email = new EmailNotifier();

        UserService service1 = new UserService(email);
        service1.register();

        System.out.println("----------------");

        Notifier fake = new FakeNotifier();

        UserService service2 = new UserService(fake);
        service2.register();
    }
}
