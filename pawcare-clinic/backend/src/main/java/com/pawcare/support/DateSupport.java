package com.pawcare.support;

import com.pawcare.exception.ApiException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import org.springframework.http.HttpStatus;

public final class DateSupport {
  private DateSupport() {
  }

  public static LocalDate parseRequired(String rawValue, String fieldName) {
    if (rawValue == null || rawValue.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " is required");
    }
    try {
      return LocalDate.parse(rawValue.trim(), DateTimeFormatter.ISO_LOCAL_DATE);
    } catch (DateTimeParseException exception) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          fieldName + " must be a valid date in YYYY-MM-DD format");
    }
  }
}
