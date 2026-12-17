package com.pawcare.config;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class ClinicClock {
  private final LocalDate today;

  public ClinicClock(@Value("${pawcare.today:2026-12-20}") String configuredToday) {
    try {
      this.today = LocalDate.parse(configuredToday.trim(), DateTimeFormatter.ISO_LOCAL_DATE);
    } catch (RuntimeException exception) {
      throw new IllegalStateException("Invalid pawcare.today value: " + configuredToday, exception);
    }
  }

  public LocalDate today() {
    return today;
  }
}
