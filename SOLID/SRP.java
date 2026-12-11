
package SOLID;

class EmailValidator {
    public boolean validate(String email) {
        return email != null && email.contains("@");
    }
}

class UserRepository {
    public void saveUser(String email, String password) {
        System.out.println("User saved: " + email);
    }
}

class EmailNotifier {
    public void sendEmail(String email) {
        System.out.println("Email sent to " + email);
    }
}

public class SRP {

    private final EmailValidator validator;
    private final UserRepository repository;
    private final EmailNotifier notifier;

    public SRP() {
        this.validator = new EmailValidator();
        this.repository = new UserRepository();
        this.notifier = new EmailNotifier();
    }

    public void register(String email, String password) {

        if (!validator.validate(email)) {
            System.out.println("Invalid Email");
            return;
        }

      
        repository.saveUser(email, password);

        notifier.sendEmail(email);
    }

    public static void main(String[] args) {

        SRP service = new SRP();

        service.register("student@gmail.com", "12345");
    }
}
