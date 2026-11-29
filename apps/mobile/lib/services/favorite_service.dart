import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'auth_service.dart';

class FavoriteService {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  final AuthService _authService = AuthService();

  // Her işlemde güncel oturumun kullanıcı ID'sini al.
  // Böylece hesap değiştiğinde önceki kullanıcının ID'si kullanılmaz.
  Future<String> _getStorageKey() async {
    final userId = await _authService.getCurrentUserId();
    return 'favorite_product_ids_$userId';
  }

  // Kayıt işlemlerini sıraya alarak hızlı tıklamalarda
  // birbirlerinin üzerine yazılmalarını önler.
  Future<void> _writeQueue = Future<void>.value();

  Future<Set<int>> loadFavorites() async {
    final key = await _getStorageKey();
    final savedData = await _storage.read(key: key);

    if (savedData == null || savedData.isEmpty) {
      return <int>{};
    }

    try {
      final decodedData = jsonDecode(savedData);

      if (decodedData is! List) {
        return <int>{};
      }

      return decodedData
          .map((item) => int.tryParse(item.toString()))
          .whereType<int>()
          .toSet();
    } catch (_) {
      return <int>{};
    }
  }

  Future<void> saveFavorites(Set<int> favoriteIds) {
    // Set'i işlem başında kopyala.
    final snapshot = favoriteIds.toList()..sort();

    final operation = _writeQueue.catchError((_) {}).then((_) async {
      final key = await _getStorageKey();

      await _storage.write(key: key, value: jsonEncode(snapshot));
    });

    _writeQueue = operation;

    return operation;
  }

  Future<void> clearFavorites() async {
    final key = await _getStorageKey();

    await _storage.delete(key: key);
  }
}
