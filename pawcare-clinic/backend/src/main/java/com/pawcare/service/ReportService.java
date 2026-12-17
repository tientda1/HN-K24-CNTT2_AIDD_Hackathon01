package com.pawcare.service;

import com.pawcare.dto.DailyReportResponse;
import com.pawcare.dto.DailyReportResponse.CapacityInfo;
import com.pawcare.dto.DailyReportResponse.CapacityReport;
import com.pawcare.dto.DailyReportResponse.RevenueReport;
import com.pawcare.model.KennelType;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import com.pawcare.repository.StayRepository;
import com.pawcare.support.DateSupport;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {
  private static final int CAPACITY_PER_KENNEL_TYPE = 4;

  private final StayRepository stayRepository;

  public ReportService(StayRepository stayRepository) {
    this.stayRepository = stayRepository;
  }

  @Transactional(readOnly = true)
  public DailyReportResponse getDailyReport(String rawDate) {
    LocalDate date = DateSupport.parseRequired(rawDate, "date");
    long smallUsed =
        stayRepository.countByCheckInDateAndKennelTypeAndStatus(
            date, KennelType.SMALL, StayStatus.BOOKED);
    long largeUsed =
        stayRepository.countByCheckInDateAndKennelTypeAndStatus(
            date, KennelType.LARGE, StayStatus.BOOKED);

    List<Stay> completedStays =
        stayRepository.findByCheckInDateAndStatusOrderByIdAsc(date, StayStatus.COMPLETED);
    long totalPrice = completedStays.stream().mapToLong(Stay::getTotalPrice).sum();
    long totalFee = completedStays.stream().mapToLong(Stay::getTotalFee).sum();
    long totalDiscount = completedStays.stream().mapToLong(Stay::getDiscount).sum();
    long finalAmount =
        completedStays.stream()
            .mapToLong(
                stay ->
                    stay.getFinalAmount() != null
                        ? stay.getFinalAmount().longValue()
                        : (long) stay.getTotalPrice() + stay.getTotalFee() - stay.getDiscount())
            .sum();

    return new DailyReportResponse(
        date,
        new CapacityReport(capacityInfo(smallUsed), capacityInfo(largeUsed)),
        new RevenueReport(
            completedStays.size(), totalPrice, totalFee, totalDiscount, finalAmount));
  }

  private CapacityInfo capacityInfo(long used) {
    int usedCount = (int) used;
    int available = Math.max(CAPACITY_PER_KENNEL_TYPE - usedCount, 0);
    return new CapacityInfo(usedCount, available, CAPACITY_PER_KENNEL_TYPE);
  }
}
