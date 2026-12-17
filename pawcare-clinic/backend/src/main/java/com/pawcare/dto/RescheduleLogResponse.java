package com.pawcare.dto;

import com.pawcare.model.RescheduleLog;
import java.time.LocalDate;

public record RescheduleLogResponse(
    Long id,
    LocalDate oldCheckInDate,
    LocalDate newCheckInDate,
    int daysBefore,
    int fee,
    LocalDate performedDate) {

  public static RescheduleLogResponse from(RescheduleLog log) {
    return new RescheduleLogResponse(
        log.getId(),
        log.getOldCheckInDate(),
        log.getNewCheckInDate(),
        log.getDaysBefore(),
        log.getFee(),
        log.getPerformedDate());
  }
}
