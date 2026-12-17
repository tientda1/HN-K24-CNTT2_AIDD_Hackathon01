package com.pawcare.dto;

import com.pawcare.model.KennelType;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import java.time.LocalDate;

public record StayResponse(
    Long id,
    String petName,
    String ownerName,
    KennelType kennelType,
    LocalDate checkInDate,
    int nights,
    int totalPrice,
    StayStatus status,
    int rescheduleCount,
    int totalFee,
    int discount,
    Integer finalAmount) {

  public static StayResponse from(Stay stay) {
    return new StayResponse(
        stay.getId(),
        stay.getPetName(),
        stay.getOwnerName(),
        stay.getKennelType(),
        stay.getCheckInDate(),
        stay.getNights(),
        stay.getTotalPrice(),
        stay.getStatus(),
        stay.getRescheduleCount(),
        stay.getTotalFee(),
        stay.getDiscount(),
        stay.getFinalAmount());
  }
}
