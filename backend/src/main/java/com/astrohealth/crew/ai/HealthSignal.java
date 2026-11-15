package com.astrohealth.crew.ai;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record HealthSignal(BigDecimal latestValue,String unit,Instant measuredAt,boolean fresh,
                           BigDecimal sevenDayAverage,BigDecimal baselineAverage,int sampleCount) {
    public static HealthSignal missing(){return new HealthSignal(null,null,null,false,null,null,0);}
}
