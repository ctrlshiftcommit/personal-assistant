package dev.luma.companion.preview;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

// One opt-in credential per installation. Bind it to the exact provider and URL.
final class ProviderKey {
  private static final String ALIAS = "luma.provider.v1";
  private final SharedPreferences store;

  ProviderKey(Context context) {
    store = context.getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
  }

  boolean has(String scope) {
    return !scope.isEmpty() && scope.equals(store.getString("scope", null));
  }

  private SecretKey key(boolean create) throws Exception {
    KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
    keys.load(null);
    if (create && !keys.containsAlias(ALIAS)) {
      KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
      generator.init(
          new KeyGenParameterSpec.Builder(
                  ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
              .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
              .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
              .build());
      return generator.generateKey();
    }
    return (SecretKey) keys.getKey(ALIAS, null);
  }

  boolean save(String scope, String secret) throws Exception {
    if (secret.isEmpty()) return store.edit().clear().commit();
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.ENCRYPT_MODE, key(true));
    cipher.updateAAD(scope.getBytes(StandardCharsets.UTF_8));
    byte[] encrypted = cipher.doFinal(secret.getBytes(StandardCharsets.UTF_8));
    return store
        .edit()
        .putString("scope", scope)
        .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
        .putString("value", Base64.encodeToString(encrypted, Base64.NO_WRAP))
        .commit();
  }

  String read(String scope) throws Exception {
    if (!has(scope)) throw new IllegalStateException("No matching credential");
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    byte[] iv = Base64.decode(store.getString("iv", ""), Base64.NO_WRAP);
    cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, iv));
    cipher.updateAAD(scope.getBytes(StandardCharsets.UTF_8));
    return new String(
        cipher.doFinal(Base64.decode(store.getString("value", ""), Base64.NO_WRAP)),
        StandardCharsets.UTF_8);
  }
}
