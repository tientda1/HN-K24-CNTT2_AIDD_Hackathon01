package com.pawcare.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "reschedule_logs")
public class RescheduleLog {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "stay_id", nullable = false)
  private Long stayId;

  @Column(name = "old_check_in_date", nullable = false)
  private LocalDate oldCheckInDate;

  @Column(name = "new_check_in_date", nullable = false)
  private LocalDate newCheckInDate;

  @Column(name = "days_before", nullable = false)
  private int daysBefore;

  @Column(nullable = false)
  private int fee;

  @Column(name = "performed_date", nullable = false)
  private LocalDate performedDate;

  public RescheduleLog() {
  }

  public RescheduleLog(
      Long stayId,
      LocalDate oldCheckInDate,
      LocalDate newCheckInDate,
      int daysBefore,
      int fee,
      LocalDate performedDate) {
    this.stayId = stayId;
    this.oldCheckInDate = oldCheckInDate;
    this.newCheckInDate = newCheckInDate;
    this.daysBefore = daysBefore;
    this.fee = fee;
    this.performedDate = performedDate;
  }

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public Long getStayId() {
    return stayId;
  }

  public void setStayId(Long stayId) {
    this.stayId = stayId;
  }

  public LocalDate getOldCheckInDate() {
    return oldCheckInDate;
  }

  public void setOldCheckInDate(LocalDate oldCheckInDate) {
    this.oldCheckInDate = oldCheckInDate;
  }

  public LocalDate getNewCheckInDate() {
    return newCheckInDate;
  }

  public void setNewCheckInDate(LocalDate newCheckInDate) {
    this.newCheckInDate = newCheckInDate;
  }

  public int getDaysBefore() {
    return daysBefore;
  }

  public void setDaysBefore(int daysBefore) {
    this.daysBefore = daysBefore;
  }

  public int getFee() {
    return fee;
  }

  public void setFee(int fee) {
    this.fee = fee;
  }

  public LocalDate getPerformedDate() {
    return performedDate;
  }

  public void setPerformedDate(LocalDate performedDate) {
    this.performedDate = performedDate;
  }
}
