package com.pawcare.service;

import com.pawcare.config.ClinicClock;
import com.pawcare.dto.CompleteStayRequest;
import com.pawcare.dto.CreateStayRequest;
import com.pawcare.dto.RescheduleLogResponse;
import com.pawcare.dto.RescheduleRequest;
import com.pawcare.dto.RescheduleResponse;
import com.pawcare.dto.StayResponse;
import com.pawcare.exception.ApiException;
import com.pawcare.model.KennelType;
import com.pawcare.model.RescheduleLog;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import com.pawcare.repository.RescheduleLogRepository;
import com.pawcare.repository.StayRepository;
import com.pawcare.support.DateSupport;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StayService {
  private static final int SMALL_PRICE_PER_NIGHT = 200_000;
  private static final int LARGE_PRICE_PER_NIGHT = 250_000;
  private static final int MAX_CAPACITY_PER_KENNEL_TYPE = 4;
  private static final int MAX_RESCHEDULE_COUNT = 2;
  private static final int MIN_NIGHTS = 1;
  private static final int MAX_NIGHTS = 30;
  private static final int MAX_NAME_LENGTH = 100;
  private static final String LOYALTY_CODE = "PAW10";
  private static final int LOYALTY_DISCOUNT_PERCENT = 10;
  private static final int LOYALTY_DISCOUNT_CAP = 100_000;

  private final StayRepository stayRepository;
  private final RescheduleLogRepository rescheduleLogRepository;
  private final ClinicClock clinicClock;

  public StayService(
      StayRepository stayRepository,
      RescheduleLogRepository rescheduleLogRepository,
      ClinicClock clinicClock) {
    this.stayRepository = stayRepository;
    this.rescheduleLogRepository = rescheduleLogRepository;
    this.clinicClock = clinicClock;
  }

  @Transactional(readOnly = true)
  public List<StayResponse> listStays(String petName, String status) {
    StayStatus statusFilter = parseStatusFilter(status);
    String petNameFilter = normalizeOptionalText(petName);
    String lowerCasePetNameFilter =
        petNameFilter == null ? null : petNameFilter.toLowerCase(Locale.ROOT);

    return stayRepository.findAllByOrderByIdAsc().stream()
        .filter(stay -> statusFilter == null || stay.getStatus() == statusFilter)
        .filter(
            stay ->
                lowerCasePetNameFilter == null
                    || stay.getPetName().toLowerCase(Locale.ROOT).contains(lowerCasePetNameFilter))
        .map(StayResponse::from)
        .toList();
  }

  @Transactional
  public StayResponse createStay(CreateStayRequest request) {
    if (request == null) {
      throw badRequest("Request body is required");
    }
    String petName = requireName(request.petName(), "petName");
    String ownerName = requireName(request.ownerName(), "ownerName");
    KennelType kennelType = parseKennelType(request.kennelType());
    LocalDate checkInDate = DateSupport.parseRequired(request.checkInDate(), "checkInDate");
    int nights = parseNights(request.nights());

    if (checkInDate.isBefore(clinicClock.today())) {
      throw badRequest("checkInDate must not be before " + clinicClock.today());
    }
    ensureCapacity(checkInDate, kennelType);

    Stay stay = new Stay();
    stay.setPetName(petName);
    stay.setOwnerName(ownerName);
    stay.setKennelType(kennelType);
    stay.setCheckInDate(checkInDate);
    stay.setNights(nights);
    stay.setTotalPrice(pricePerNight(kennelType) * nights);
    stay.setStatus(StayStatus.BOOKED);
    stay.setRescheduleCount(0);
    stay.setTotalFee(0);
    stay.setDiscount(0);
    stay.setFinalAmount(null);

    return StayResponse.from(stayRepository.save(stay));
  }

  @Transactional
  public StayResponse cancelStay(Long stayId) {
    Stay stay = findStay(stayId);
    if (stay.getStatus() != StayStatus.BOOKED) {
      throw conflict("Only BOOKED stays can be cancelled");
    }
    stay.setStatus(StayStatus.CANCELLED);
    return StayResponse.from(stayRepository.save(stay));
  }

  @Transactional
  public RescheduleResponse rescheduleStay(Long stayId, RescheduleRequest request) {
    Stay stay = findStay(stayId);
    if (stay.getStatus() != StayStatus.BOOKED) {
      throw conflict("Only BOOKED stays can be rescheduled");
    }
    if (request == null) {
      throw badRequest("Request body is required");
    }

    LocalDate newDate = DateSupport.parseRequired(request.newDate(), "newDate");
    LocalDate oldDate = stay.getCheckInDate();
    if (newDate.equals(oldDate)) {
      throw badRequest("newDate must be different from the current check-in date");
    }
    if (newDate.isBefore(clinicClock.today())) {
      throw badRequest("newDate must not be before " + clinicClock.today());
    }
    if (stay.getRescheduleCount() >= MAX_RESCHEDULE_COUNT) {
      throw conflict("A stay can be rescheduled at most " + MAX_RESCHEDULE_COUNT + " times");
    }

    long daysBefore = ChronoUnit.DAYS.between(clinicClock.today(), oldDate);
    if (daysBefore < 0) {
      throw conflict("A stay whose check-in date has already passed cannot be rescheduled");
    }
    ensureCapacity(newDate, stay.getKennelType());
    int fee = calculateRescheduleFee(stay.getTotalPrice(), daysBefore);

    stay.setCheckInDate(newDate);
    stay.setRescheduleCount(stay.getRescheduleCount() + 1);
    stay.setTotalFee(stay.getTotalFee() + fee);
    Stay savedStay = stayRepository.save(stay);

    rescheduleLogRepository.save(
        new RescheduleLog(
            savedStay.getId(),
            oldDate,
            newDate,
            (int) daysBefore,
            fee,
            clinicClock.today()));

    return new RescheduleResponse(
        StayResponse.from(savedStay), fee, getRescheduleHistory(savedStay.getId()));
  }

  @Transactional(readOnly = true)
  public List<RescheduleLogResponse> getRescheduleHistory(Long stayId) {
    findStay(stayId);
    return rescheduleLogRepository.findByStayIdOrderByIdAsc(stayId).stream()
        .map(RescheduleLogResponse::from)
        .toList();
  }

  @Transactional
  public StayResponse completeStay(Long stayId, CompleteStayRequest request) {
    Stay stay = findStay(stayId);
    if (stay.getStatus() != StayStatus.BOOKED) {
      throw conflict("Only BOOKED stays can be completed");
    }

    String loyaltyCode = request == null ? null : normalizeOptionalText(request.loyaltyCode());
    int discount = 0;
    if (loyaltyCode != null) {
      if (!LOYALTY_CODE.equals(loyaltyCode)) {
        throw badRequest("Invalid loyalty code");
      }
      if (stay.getNights() < 2) {
        throw badRequest("PAW10 requires a stay of at least 2 nights");
      }
      discount =
          Math.min(
              (int) Math.round(stay.getTotalPrice() * (LOYALTY_DISCOUNT_PERCENT / 100.0)),
              LOYALTY_DISCOUNT_CAP);
    }

    stay.setDiscount(discount);
    stay.setFinalAmount(stay.getTotalPrice() + stay.getTotalFee() - discount);
    stay.setStatus(StayStatus.COMPLETED);
    return StayResponse.from(stayRepository.save(stay));
  }

  private Stay findStay(Long stayId) {
    if (stayId == null) {
      throw badRequest("stayId is required");
    }
    return stayRepository
        .findById(stayId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stay not found"));
  }

  private void ensureCapacity(LocalDate checkInDate, KennelType kennelType) {
    long bookedCount =
        stayRepository.countByCheckInDateAndKennelTypeAndStatus(
            checkInDate, kennelType, StayStatus.BOOKED);
    if (bookedCount >= MAX_CAPACITY_PER_KENNEL_TYPE) {
      throw conflict(
          "Kennel type "
              + kennelType
              + " is fully booked on "
              + checkInDate
              + " (max "
              + MAX_CAPACITY_PER_KENNEL_TYPE
              + " BOOKED stays per type per day)");
    }
  }

  private int calculateRescheduleFee(int totalPrice, long daysBefore) {
    if (daysBefore >= 3) {
      return 0;
    }
    if (daysBefore >= 1) {
      return (int) Math.round(totalPrice * 0.15);
    }
    return (int) Math.round(totalPrice * 0.30);
  }

  private int pricePerNight(KennelType kennelType) {
    return kennelType == KennelType.SMALL ? SMALL_PRICE_PER_NIGHT : LARGE_PRICE_PER_NIGHT;
  }

  private String requireName(String rawValue, String fieldName) {
    String value = normalizeOptionalText(rawValue);
    if (value == null) {
      throw badRequest(fieldName + " must not be blank");
    }
    if (value.length() > MAX_NAME_LENGTH) {
      throw badRequest(fieldName + " must be at most " + MAX_NAME_LENGTH + " characters");
    }
    return value;
  }

  private String normalizeOptionalText(String rawValue) {
    if (rawValue == null) {
      return null;
    }
    String trimmed = rawValue.trim();
    return trimmed.isEmpty() ? null : trimmed;
  }

  private int parseNights(Integer nights) {
    if (nights == null || nights < MIN_NIGHTS || nights > MAX_NIGHTS) {
      throw badRequest("nights must be an integer between " + MIN_NIGHTS + " and " + MAX_NIGHTS);
    }
    return nights;
  }

  private KennelType parseKennelType(String rawValue) {
    String value = normalizeOptionalText(rawValue);
    if (value == null) {
      throw badRequest("kennelType is required");
    }
    try {
      return KennelType.valueOf(value.toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException exception) {
      throw badRequest("kennelType must be SMALL or LARGE");
    }
  }

  private StayStatus parseStatusFilter(String rawValue) {
    String value = normalizeOptionalText(rawValue);
    if (value == null) {
      return null;
    }
    try {
      return StayStatus.valueOf(value);
    } catch (IllegalArgumentException exception) {
      throw badRequest("status must be one of BOOKED, CANCELLED, COMPLETED");
    }
  }

  private ApiException badRequest(String message) {
    return new ApiException(HttpStatus.BAD_REQUEST, message);
  }

  private ApiException conflict(String message) {
    return new ApiException(HttpStatus.CONFLICT, message);
  }
}
