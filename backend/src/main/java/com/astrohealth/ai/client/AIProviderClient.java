
package com.astrohealth.ai.client;

public interface AIProviderClient {

    boolean isEnabled();

    String generate(String prompt);

    String getProviderName();
}
