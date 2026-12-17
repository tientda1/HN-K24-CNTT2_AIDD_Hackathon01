const BASE_URL = process.env.PAWCARE_API_BASE || "http://localhost:8080";

let failures = 0;
let checks = 0;

function check(label, condition, detail = "") {
  checks += 1;
  if (condition) {
    console.log(`PASS ${label}`);
    return;
  }
  failures += 1;
  console.log(`FAIL ${label}${detail ? ` - ${detail}` : ""}`);
}

async function call(label, method, path, body) {
  const options = {
    method,
    headers: { Accept: "application/json" },
  };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  console.log(`\n[${label}] ${method} ${path}`);
  if (body !== undefined) {
    console.log(`BODY ${JSON.stringify(body)}`);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  console.log(`STATUS ${response.status}`);
  console.log(JSON.stringify(data));
  return { status: response.status, data };
}

function findById(stays, id) {
  return stays.find((stay) => stay.id === id);
}

function section(title) {
  console.log(`\n\n===== ${title} =====`);
}

async function main() {
  section("HEALTH");
  const health = await call("P0-01", "GET", "/api/health");
  check(
    "P0-01 health returns TODAY=2026-12-20",
    health.status === 200 && health.data.today === "2026-12-20",
  );

  section("PROBLEM 1 - LIST AND FILTERS");
  const all = await call("P1-01", "GET", "/api/stays");
  check("P1-01 list returns 200", all.status === 200);
  check("P1-01 list has 9 seeded stays", Array.isArray(all.data) && all.data.length === 9);
  check(
    "P1-01 list is sorted ascending by id",
    Array.isArray(all.data) &&
      all.data.every((stay, index) => index === 0 || all.data[index - 1].id < stay.id),
  );

  const byName = await call(
    "P1-02",
    "GET",
    `/api/stays?petName=${encodeURIComponent(" milo ")}`,
  );
  check(
    "P1-02 trimmed case-insensitive name filter finds Milo",
    byName.status === 200 && byName.data.length === 1 && byName.data[0].petName === "Milo",
  );

  const byPartialName = await call("P1-03", "GET", "/api/stays?petName=ong");
  check(
    "P1-03 partial name filter finds Bong",
    byPartialName.status === 200 &&
      byPartialName.data.some((stay) => stay.petName === "Bong"),
  );

  const booked = await call("P1-04", "GET", "/api/stays?status=BOOKED");
  check(
    "P1-04 status filter BOOKED returns only BOOKED stays",
    booked.status === 200 &&
      booked.data.length === 7 &&
      booked.data.every((stay) => stay.status === "BOOKED"),
  );

  const cancelled = await call("P1-05", "GET", "/api/stays?status=CANCELLED");
  check(
    "P1-05 status filter CANCELLED returns only CANCELLED stays",
    cancelled.status === 200 &&
      cancelled.data.length === 1 &&
      cancelled.data[0].id === 4,
  );

  const combined = await call(
    "P1-06",
    "GET",
    `/api/stays?petName=${encodeURIComponent("bo")}&status=BOOKED`,
  );
  check(
    "P1-06 combined name and status filter finds Bong",
    combined.status === 200 &&
      combined.data.length === 1 &&
      combined.data[0].id === 2,
  );

  const badStatus = await call("P1-07", "GET", "/api/stays?status=PAID");
  check(
    "P1-07 invalid status returns 400 with JSON error",
    badStatus.status === 400 && typeof badStatus.data.error === "string",
  );

  section("PROBLEM 1 - CREATE VALIDATION AND PRICING");
  const blankPet = await call("P1-08", "POST", "/api/stays", {
    petName: "   ",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 2,
  });
  check("P1-08 blank petName returns 400", blankPet.status === 400);

  const blankOwner = await call("P1-09", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: " ",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 2,
  });
  check("P1-09 blank ownerName returns 400", blankOwner.status === 400);

  const badKennel = await call("P1-10", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "XL",
    checkInDate: "2026-12-24",
    nights: 2,
  });
  check("P1-10 invalid kennelType returns 400", badKennel.status === 400);

  const invalidCalendar = await call("P1-11", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-02-31",
    nights: 2,
  });
  check("P1-11 invalid calendar date returns 400", invalidCalendar.status === 400);

  const invalidFormat = await call("P1-12", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026/12/24",
    nights: 2,
  });
  check("P1-12 invalid date format returns 400", invalidFormat.status === 400);

  const beforeToday = await call("P1-13", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-19",
    nights: 2,
  });
  check("P1-13 date before TODAY returns 400", beforeToday.status === 400);

  const zeroNights = await call("P1-14", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 0,
  });
  check("P1-14 nights=0 returns 400", zeroNights.status === 400);

  const tooManyNights = await call("P1-15", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 31,
  });
  check("P1-15 nights=31 returns 400", tooManyNights.status === 400);

  const nonIntegerNights = await call("P1-16", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: "abc",
  });
  check("P1-16 non-integer nights returns 400", nonIntegerNights.status === 400);

  const fractionalNights = await call("P1-16b", "POST", "/api/stays", {
    petName: "Pet",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 2.5,
  });
  check("P1-16b fractional nights returns 400", fractionalNights.status === 400);

  const createdSmall = await call("P1-17", "POST", "/api/stays", {
    petName: "Luna",
    ownerName: "Nguyen Van A",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 3,
  });
  check(
    "P1-17 create SMALL 3 nights returns 201 and totalPrice=600000",
    createdSmall.status === 201 &&
      createdSmall.data.totalPrice === 600000 &&
      createdSmall.data.status === "BOOKED",
  );

  const createdLarge = await call("P1-18", "POST", "/api/stays", {
    petName: "Rocky",
    ownerName: "Tran Van B",
    kennelType: "LARGE",
    checkInDate: "2026-12-24",
    nights: 2,
  });
  check(
    "P1-18 create LARGE 2 nights returns 201 and totalPrice=500000",
    createdLarge.status === 201 && createdLarge.data.totalPrice === 500000,
  );

  const fullSmall = await call("P1-19", "POST", "/api/stays", {
    petName: "FifthSmall",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-26",
    nights: 1,
  });
  check("P1-19 fifth SMALL on full date returns 409", fullSmall.status === 409);

  const largeOnFullSmallDate = await call("P1-20", "POST", "/api/stays", {
    petName: "LargeOn26",
    ownerName: "Owner",
    kennelType: "LARGE",
    checkInDate: "2026-12-26",
    nights: 1,
  });
  check(
    "P1-20 LARGE on date with full SMALL capacity returns 201",
    largeOnFullSmallDate.status === 201,
  );

  const smallIds = [];
  for (let index = 1; index <= 4; index += 1) {
    const created = await call(`P1-21-${index}`, "POST", "/api/stays", {
      petName: `Small23-${index}`,
      ownerName: "Owner",
      kennelType: "SMALL",
      checkInDate: "2026-12-23",
      nights: 1,
    });
    check(
      `P1-21-${index} create SMALL #${index} on 2026-12-23 returns 201`,
      created.status === 201 && created.data.totalPrice === 200000,
    );
    smallIds.push(created.data.id);
  }

  const fifthOn23 = await call("P1-22", "POST", "/api/stays", {
    petName: "FifthSmall23",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-23",
    nights: 1,
  });
  check("P1-22 fifth SMALL on 2026-12-23 returns 409", fifthOn23.status === 409);

  section("PROBLEM 1 - CANCEL");
  const cancelCancelled = await call("P1-23", "POST", "/api/stays/4/cancel");
  check("P1-23 cancel CANCELLED stay returns 409", cancelCancelled.status === 409);

  const cancelCompleted = await call("P1-24", "POST", "/api/stays/5/cancel");
  check("P1-24 cancel COMPLETED stay returns 409", cancelCompleted.status === 409);

  const cancelMissing = await call("P1-25", "POST", "/api/stays/99999/cancel");
  check("P1-25 cancel missing stay returns 404", cancelMissing.status === 404);

  const cancelBooked = await call(
    "P1-26",
    "POST",
    `/api/stays/${createdSmall.data.id}/cancel`,
  );
  check(
    "P1-26 cancel BOOKED stay returns 200 and CANCELLED",
    cancelBooked.status === 200 && cancelBooked.data.status === "CANCELLED",
  );

  const cancelAgain = await call(
    "P1-27",
    "POST",
    `/api/stays/${createdSmall.data.id}/cancel`,
  );
  check("P1-27 cancel same stay again returns 409", cancelAgain.status === 409);

  const cancelledList = await call("P1-28", "GET", "/api/stays?status=CANCELLED");
  check(
    "P1-28 cancelled stay row still exists after cancel",
    cancelledList.status === 200 &&
      cancelledList.data.some((stay) => stay.id === createdSmall.data.id),
  );

  section("PROBLEM 2 - RESCHEDULE");
  const rescheduleInvalidCalendar = await call(
    "P2-01",
    "PUT",
    "/api/stays/9/reschedule",
    { newDate: "2026-02-31" },
  );
  check("P2-01 invalid calendar date returns 400", rescheduleInvalidCalendar.status === 400);

  const rescheduleInvalidFormat = await call(
    "P2-02",
    "PUT",
    "/api/stays/9/reschedule",
    { newDate: "20-12-2026" },
  );
  check("P2-02 invalid date format returns 400", rescheduleInvalidFormat.status === 400);

  const rescheduleBeforeToday = await call(
    "P2-03",
    "PUT",
    "/api/stays/9/reschedule",
    { newDate: "2026-12-19" },
  );
  check("P2-03 date before TODAY returns 400", rescheduleBeforeToday.status === 400);

  const rescheduleSameDate = await call(
    "P2-04",
    "PUT",
    "/api/stays/9/reschedule",
    { newDate: "2026-12-26" },
  );
  check("P2-04 same as old date returns 400", rescheduleSameDate.status === 400);

  const rescheduleCancelled = await call("P2-05", "PUT", "/api/stays/4/reschedule", {
    newDate: "2026-12-27",
  });
  check("P2-05 reschedule CANCELLED stay returns 409", rescheduleCancelled.status === 409);

  const rescheduleCompleted = await call("P2-06", "PUT", "/api/stays/5/reschedule", {
    newDate: "2026-12-27",
  });
  check("P2-06 reschedule COMPLETED stay returns 409", rescheduleCompleted.status === 409);

  const rescheduleMissing = await call(
    "P2-07",
    "PUT",
    "/api/stays/99999/reschedule",
    { newDate: "2026-12-27" },
  );
  check("P2-07 reschedule missing stay returns 404", rescheduleMissing.status === 404);

  const rescheduleFull = await call("P2-08", "PUT", "/api/stays/2/reschedule", {
    newDate: "2026-12-23",
  });
  check("P2-08 reschedule to full SMALL date returns 409", rescheduleFull.status === 409);

  const reschedule15 = await call("P2-09", "PUT", "/api/stays/2/reschedule", {
    newDate: "2026-12-29",
  });
  check(
    "P2-09 reschedule 2 days before returns fee=90000 (15%)",
    reschedule15.status === 200 &&
      reschedule15.data.fee === 90000 &&
      reschedule15.data.stay.checkInDate === "2026-12-29" &&
      reschedule15.data.stay.totalFee === 90000 &&
      reschedule15.data.stay.rescheduleCount === 1,
  );
  check(
    "P2-09 response history has one persisted entry",
    reschedule15.data.history.length === 1 &&
      reschedule15.data.history[0].daysBefore === 2 &&
      reschedule15.data.history[0].fee === 90000 &&
      reschedule15.data.history[0].performedDate === "2026-12-20",
  );

  const reschedule30 = await call("P2-10", "PUT", "/api/stays/3/reschedule", {
    newDate: "2026-12-23",
  });
  check(
    "P2-10 reschedule on check-in day returns fee=150000 (30%) and LARGE capacity is separate",
    reschedule30.status === 200 &&
      reschedule30.data.fee === 150000 &&
      reschedule30.data.stay.checkInDate === "2026-12-23" &&
      reschedule30.data.stay.kennelType === "LARGE",
  );

  const rescheduleToFull = await call("P2-11", "PUT", "/api/stays/9/reschedule", {
    newDate: "2026-12-23",
  });
  check("P2-11 reschedule to full SMALL date returns 409", rescheduleToFull.status === 409);

  const rescheduleFree1 = await call("P2-12", "PUT", "/api/stays/1/reschedule", {
    newDate: "2026-12-27",
  });
  check(
    "P2-12 reschedule 5 days before returns fee=0",
    rescheduleFree1.status === 200 &&
      rescheduleFree1.data.fee === 0 &&
      rescheduleFree1.data.stay.rescheduleCount === 1,
  );

  const rescheduleFree2 = await call("P2-13", "PUT", "/api/stays/1/reschedule", {
    newDate: "2026-12-28",
  });
  check(
    "P2-13 second reschedule returns fee=0 and count=2",
    rescheduleFree2.status === 200 &&
      rescheduleFree2.data.fee === 0 &&
      rescheduleFree2.data.stay.rescheduleCount === 2,
  );

  const rescheduleThird = await call("P2-14", "PUT", "/api/stays/1/reschedule", {
    newDate: "2026-12-29",
  });
  check("P2-14 third reschedule returns 409", rescheduleThird.status === 409);

  const history1 = await call("P2-15", "GET", "/api/stays/1/reschedule-history");
  check(
    "P2-15 history for stay 1 has two entries with old/new dates",
    history1.status === 200 &&
      history1.data.length === 2 &&
      history1.data[0].oldCheckInDate === "2026-12-25" &&
      history1.data[0].newCheckInDate === "2026-12-27" &&
      history1.data[1].oldCheckInDate === "2026-12-27" &&
      history1.data[1].newCheckInDate === "2026-12-28",
  );

  const history2 = await call("P2-16", "GET", "/api/stays/2/reschedule-history");
  check(
    "P2-16 history for stay 2 has one entry",
    history2.status === 200 && history2.data.length === 1,
  );

  const historyMissing = await call(
    "P2-17",
    "GET",
    "/api/stays/99999/reschedule-history",
  );
  check("P2-17 history of missing stay returns 404", historyMissing.status === 404);

  section("PROBLEM 3 - COMPLETE AND LOYALTY CODE");
  const completePaw10 = await call("P3-01", "POST", "/api/stays/2/complete", {
    loyaltyCode: "PAW10",
  });
  check(
    "P3-01 complete stay 2 with PAW10 returns discount=60000 and finalAmount=630000",
    completePaw10.status === 200 &&
      completePaw10.data.status === "COMPLETED" &&
      completePaw10.data.discount === 60000 &&
      completePaw10.data.finalAmount === 630000 &&
      completePaw10.data.totalFee === 90000,
  );

  const completeAgain = await call("P3-02", "POST", "/api/stays/2/complete", {
    loyaltyCode: "PAW10",
  });
  check("P3-02 complete COMPLETED stay returns 409", completeAgain.status === 409);

  const cancelAfterComplete = await call("P3-03", "POST", "/api/stays/2/cancel");
  check("P3-03 cancel after COMPLETED returns 409", cancelAfterComplete.status === 409);

  const rescheduleAfterComplete = await call(
    "P3-04",
    "PUT",
    "/api/stays/2/reschedule",
    { newDate: "2026-12-30" },
  );
  check(
    "P3-04 reschedule after COMPLETED returns 409",
    rescheduleAfterComplete.status === 409,
  );

  const completeCancelled = await call("P3-05", "POST", "/api/stays/4/complete", {});
  check("P3-05 complete CANCELLED stay returns 409", completeCancelled.status === 409);

  const completeCompleted = await call("P3-06", "POST", "/api/stays/5/complete", {});
  check("P3-06 complete COMPLETED stay returns 409", completeCompleted.status === 409);

  const completeMissing = await call("P3-07", "POST", "/api/stays/99999/complete", {});
  check("P3-07 complete missing stay returns 404", completeMissing.status === 404);

  const invalidLoyalty = await call("P3-08", "POST", "/api/stays/3/complete", {
    loyaltyCode: "PAW20",
  });
  check("P3-08 invalid loyalty code returns 400", invalidLoyalty.status === 400);

  const luckyStillBooked = await call(
    "P3-08b",
    "GET",
    `/api/stays?petName=${encodeURIComponent("Lucky")}`,
  );
  check(
    "P3-08b invalid loyalty code does not change stay status",
    luckyStillBooked.status === 200 &&
      luckyStillBooked.data.length === 1 &&
      luckyStillBooked.data[0].status === "BOOKED",
  );

  const completeLucky = await call("P3-09", "POST", "/api/stays/3/complete", {
    loyaltyCode: "PAW10",
  });
  check(
    "P3-09 complete stay 3 with PAW10 returns discount=50000 and finalAmount=600000",
    completeLucky.status === 200 &&
      completeLucky.data.discount === 50000 &&
      completeLucky.data.finalAmount === 600000 &&
      completeLucky.data.totalFee === 150000,
  );

  const tiny = await call("P3-10", "POST", "/api/stays", {
    petName: "Tiny",
    ownerName: "Owner",
    kennelType: "SMALL",
    checkInDate: "2026-12-24",
    nights: 1,
  });
  check(
    "P3-10 create one-night stay returns 201",
    tiny.status === 201 && tiny.data.nights === 1,
  );

  const paw10OneNight = await call(
    "P3-11",
    "POST",
    `/api/stays/${tiny.data.id}/complete`,
    { loyaltyCode: "PAW10" },
  );
  check("P3-11 PAW10 on one-night stay returns 400", paw10OneNight.status === 400);

  const completeWithoutCode = await call(
    "P3-12",
    "POST",
    `/api/stays/${tiny.data.id}/complete`,
  );
  check(
    "P3-12 complete without body returns discount=0 and finalAmount=200000",
    completeWithoutCode.status === 200 &&
      completeWithoutCode.data.discount === 0 &&
      completeWithoutCode.data.finalAmount === 200000,
  );

  const big = await call("P3-13", "POST", "/api/stays", {
    petName: "Big",
    ownerName: "Owner",
    kennelType: "LARGE",
    checkInDate: "2026-12-24",
    nights: 30,
  });
  check(
    "P3-13 create LARGE 30 nights returns totalPrice=7500000",
    big.status === 201 && big.data.totalPrice === 7500000,
  );

  const paw10Cap = await call(
    "P3-14",
    "POST",
    `/api/stays/${big.data.id}/complete`,
    { loyaltyCode: "PAW10" },
  );
  check(
    "P3-14 PAW10 discount is capped at 100000",
    paw10Cap.status === 200 &&
      paw10Cap.data.discount === 100000 &&
      paw10Cap.data.finalAmount === 7400000,
  );

  section("PROBLEM 3 - DAILY REPORT");
  const report29 = await call("P3-15", "GET", "/api/reports/daily?date=2026-12-29");
  check(
    "P3-15 report 2026-12-29 has stay 2 revenue 600000/90000/60000/630000",
    report29.status === 200 &&
      report29.data.revenue.completedStays === 1 &&
      report29.data.revenue.totalPrice === 600000 &&
      report29.data.revenue.totalFee === 90000 &&
      report29.data.revenue.totalDiscount === 60000 &&
      report29.data.revenue.finalAmount === 630000,
  );

  const report26 = await call("P3-16", "GET", "/api/reports/daily?date=2026-12-26");
  check(
    "P3-16 report 2026-12-26 has SMALL 4/4 and LARGE 1/4",
    report26.status === 200 &&
      report26.data.capacity.small.used === 4 &&
      report26.data.capacity.small.available === 0 &&
      report26.data.capacity.large.used === 1 &&
      report26.data.capacity.large.available === 3,
  );

  const report23 = await call("P3-17", "GET", "/api/reports/daily?date=2026-12-23");
  check(
    "P3-17 report 2026-12-23 separates capacities and revenue",
    report23.status === 200 &&
      report23.data.capacity.small.used === 4 &&
      report23.data.capacity.large.used === 0 &&
      report23.data.revenue.completedStays === 1 &&
      report23.data.revenue.totalPrice === 500000 &&
      report23.data.revenue.totalFee === 150000 &&
      report23.data.revenue.totalDiscount === 50000 &&
      report23.data.revenue.finalAmount === 600000,
  );

  const report15 = await call("P3-18", "GET", "/api/reports/daily?date=2026-12-15");
  check(
    "P3-18 report 2026-12-15 includes seeded COMPLETED stay Max",
    report15.status === 200 &&
      report15.data.revenue.completedStays === 1 &&
      report15.data.revenue.totalPrice === 500000 &&
      report15.data.revenue.finalAmount === 500000,
  );

  const reportMissingDate = await call("P3-19", "GET", "/api/reports/daily");
  check("P3-19 report without date returns 400", reportMissingDate.status === 400);

  const reportInvalidDate = await call(
    "P3-20",
    "GET",
    "/api/reports/daily?date=2026-02-31",
  );
  check("P3-20 report with invalid date returns 400", reportInvalidDate.status === 400);

  section("FINAL STATE CHECKS");
  const finalList = await call("F-01", "GET", "/api/stays");
  check(
    "F-01 final list is sorted ascending by id",
    finalList.status === 200 &&
      finalList.data.every(
        (stay, index) => index === 0 || finalList.data[index - 1].id < stay.id,
      ),
  );

  const stay2 = findById(finalList.data, 2);
  check(
    "F-02 stay 2 is COMPLETED with persisted totalFee/discount/finalAmount",
    stay2.status === "COMPLETED" &&
      stay2.totalFee === 90000 &&
      stay2.discount === 60000 &&
      stay2.finalAmount === 630000,
  );

  const stay3 = findById(finalList.data, 3);
  check(
    "F-03 stay 3 is COMPLETED with persisted totalFee/discount/finalAmount",
    stay3.status === "COMPLETED" &&
      stay3.totalFee === 150000 &&
      stay3.discount === 50000 &&
      stay3.finalAmount === 600000,
  );

  const cancelledRow = findById(finalList.data, createdSmall.data.id);
  check(
    "F-04 cancelled stay row still exists in the list",
    cancelledRow && cancelledRow.status === "CANCELLED",
  );

  const largeOn26 = findById(finalList.data, largeOnFullSmallDate.data.id);
  check(
    "F-05 LARGE stay on 2026-12-26 remains BOOKED while SMALL is full",
    largeOn26 && largeOn26.status === "BOOKED",
  );

  const finalBooked = await call("F-06", "GET", "/api/stays?status=BOOKED");
  check(
    "F-06 final BOOKED list contains 11 stays",
    finalBooked.status === 200 && finalBooked.data.length === 11,
  );

  console.log(`\n\n===== SUMMARY: ${checks} checks, ${failures} failure(s) =====`);
  if (failures === 0) {
    console.log("ALL CHECKS PASSED");
  } else {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("VERIFICATION ABORTED", error);
  process.exitCode = 1;
});
