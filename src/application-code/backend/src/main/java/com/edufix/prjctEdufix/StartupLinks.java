package com.edufix.prjctEdufix;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class StartupLinks {

    @EventListener(ApplicationReadyEvent.class)
    public void print() {
        System.out.println("\n=== EduFix backend запущен ===");
        System.out.println("Ping:    http://localhost:8080/api/ping");
        System.out.println("Tests:   http://localhost:8080/api/tests");
        System.out.println("Progress: http://localhost:8080/api/progress/errors-by-topic\n");
    }
}