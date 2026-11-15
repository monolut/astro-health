package com.astrohealth.crew.ai;

public record TaskRecommendation(Long taskId,Long previousAstronautId,Long recommendedAstronautId,
                                 String disposition,String reason) {}
