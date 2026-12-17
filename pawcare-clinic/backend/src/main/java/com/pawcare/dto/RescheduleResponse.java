package com.pawcare.dto;

import java.util.List;

public record RescheduleResponse(StayResponse stay, int fee, List<RescheduleLogResponse> history) {
}
