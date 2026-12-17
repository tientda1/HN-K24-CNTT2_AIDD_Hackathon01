package com.pawcare.dto;

import java.time.LocalDate;

public record DailyReportResponse(LocalDate date, CapacityReport capacity, RevenueReport revenue) {

  public record CapacityReport(CapacityInfo small, CapacityInfo large) {
  }

  public record CapacityInfo(int used, int available, int total) {
  }

  public record RevenueReport(
      long completedStays,
      long totalPrice,
      long totalFee,
      long totalDiscount,
      long finalAmount) {
  }
}
