import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'auth_service.dart';

class FavoriteService {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  final AuthService _authService = AuthService();

  int? _userId;

  Future<String> _getStorageKey() async {
    _userId ??= await _authService.getCurrentUserId();

    return 'favorite_product_ids_$_userId';
  }

  Future<Set<int>> loadFavorites() async {
    final key = await _getStorageKey();
    final savedData = await _storage.read(key: key);

    if (savedData == null || savedData.isEmpty) {
      return <int>{};
    }

    final decodedData = jsonDecode(savedData);

    if (decodedData is! List) {
      return <int>{};
    }

    return decodedData
        .map((item) => int.tryParse(item.toString()))
        .whereType<int>()
        .toSet();
  }

  Future<void> saveFavorites(Set<int> favoriteIds) async {
    final key = await _getStorageKey();

    await _storage.write(key: key, value: jsonEncode(favoriteIds.toList()));
  }
}
