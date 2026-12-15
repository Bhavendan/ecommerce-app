package org.example.ecommerceapp;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = "jwt.secret=test-only-context-load-secret-minimum-32-bytes")
class EcommerceAppApplicationTests {

    @Test
    void contextLoads() {
    }

}
