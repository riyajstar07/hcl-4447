
package SOLID;


interface ShippingCost {
    double calculate(double weight);
}

class StandardShipping implements ShippingCost {
    public double calculate(double weight) {
        return weight * 10;
    }
}

class ExpressShipping implements ShippingCost {
    public double calculate(double weight) {
        return weight * 20;
    }
}

class InternationalShipping implements ShippingCost {
    public double calculate(double weight) {
        return weight * 50;
    }
}

public class OCP {

    public static void main(String[] args) {

        ShippingCost standard = new StandardShipping();
        ShippingCost express = new ExpressShipping();
        ShippingCost international = new InternationalShipping();

        System.out.println("Standard Shipping: " +
                standard.calculate(5));

        System.out.println("Express Shipping: " +
                express.calculate(5));

        System.out.println("International Shipping: " +
                international.calculate(5));
    }
}
