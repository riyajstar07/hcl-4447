
package SOLID;

interface Printer {
    void print();
}

interface Scanner {
    void scan();
}

interface Fax {
    void fax();
}

class BasicPrinter implements Printer {

    public void print() {
        System.out.println("Printing document");
    }
}

// Multi-function Printer
class MultiFunctionPrinter implements Printer, Scanner, Fax {

    public void print() {
        System.out.println("Printing document");
    }

    public void scan() {
        System.out.println("Scanning document");
    }

    public void fax() {
        System.out.println("Sending fax");
    }
}

public class ISP {

    public static void main(String[] args) {

        BasicPrinter basic = new BasicPrinter();
        basic.print();

        MultiFunctionPrinter multi =
                new MultiFunctionPrinter();

        multi.print();
        multi.scan();
        multi.fax();
    }
}
