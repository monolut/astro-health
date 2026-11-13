package com.astrohealth.analytics.repository;

import com.astrohealth.alerts.enums.AlertStatus;

public interface AlertCountRow { Long getAstronautId(); AlertStatus getStatus(); Long getCount(); }
