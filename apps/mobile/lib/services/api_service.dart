import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/branch.dart';
import '../models/branch_product.dart';
import '../models/product_option_group.dart';
import 'auth_service.dart';

class ApiService {
  final AuthService _authService = AuthService();

  Map<String, dynamic> _decodeResponse(http.Response response) {
    if (response.body.isEmpty) {
      return {};
    }

    final decoded = jsonDecode(response.body);

    if (decoded is Map<String, dynamic>) {
      return decoded;
    }

    return {'data': decoded};
  }

  Exception _responseException(
    Map<String, dynamic> data,
    String defaultMessage,
  ) {
    final message = data['message'];

    return Exception(
      message is List
          ? message.join(', ')
          : message?.toString() ?? defaultMessage,
    );
  }

  Future<Map<String, String>> _authHeaders() async {
    final token = await _authService.getToken();

    if (token == null || token.isEmpty) {
      throw Exception('Oturum bulunamadı. Lütfen tekrar giriş yapın.');
    }

    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };
  }

  Future<void> getProducts() async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/products');

    try {
      final response = await http.get(url);

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        debugPrint('Ürünler başarıyla alındı:');
        debugPrint(data.toString());
      } else {
        debugPrint('Hata: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint('Bağlantı hatası: $e');
    }
  }

  Future<List<Branch>> getBranches() async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/branches');

    try {
      final response = await http.get(url);

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);

        return data.map((item) {
          return Branch.fromJson(Map<String, dynamic>.from(item));
        }).toList();
      } else {
        throw Exception('Şubeler alınamadı: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint('Şube bağlantı hatası: $e');
      rethrow;
    }
  }

  Future<List<BranchProduct>> getBranchProducts(int branchId) async {
    final url = Uri.parse(
      '${ApiConfig.baseUrl}/api/branches/$branchId/products',
    );

    try {
      final response = await http.get(url);

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);

        return data.map((item) {
          return BranchProduct.fromJson(Map<String, dynamic>.from(item));
        }).toList();
      } else {
        throw Exception('Ürünler alınamadı: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint('Ürün bağlantı hatası: $e');
      rethrow;
    }
  }

  Future<List<ProductOptionGroup>> getProductOptions(
    int branchId,
    int productId,
  ) async {
    final url = Uri.parse(
      '${ApiConfig.baseUrl}/api/branches/$branchId/products/$productId/options',
    );

    try {
      final response = await http.get(url);

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);

        return data.map((item) {
          return ProductOptionGroup.fromJson(Map<String, dynamic>.from(item));
        }).toList();
      } else {
        throw Exception('Ürün seçenekleri alınamadı: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint('Ürün seçenekleri bağlantı hatası: $e');
      rethrow;
    }
  }

  Future<List<Map<String, dynamic>>> getActiveCampaigns(int branchId) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/campaigns')
        .replace(queryParameters: {'branchId': branchId.toString()});

    final response = await http.get(url);

    if (response.statusCode < 200 || response.statusCode >= 300) {
      final data = _decodeResponse(response);
      throw _responseException(data, 'Kampanyalar alınamadı.');
    }

    if (response.body.isEmpty) {
      return [];
    }

    final decoded = jsonDecode(response.body);

    final List<dynamic> campaigns;

    if (decoded is List) {
      campaigns = decoded;
    } else if (decoded is Map && decoded['data'] is List) {
      campaigns = decoded['data'] as List;
    } else {
      throw Exception('Kampanya bilgileri beklenen formatta alınamadı.');
    }

    final result = campaigns
        .map((item) => Map<String, dynamic>.from(item))
        .toList();

    result.sort((a, b) {
      final aBranchId = _readNullableInt(a['branch_id'] ?? a['branchId']);
      final bBranchId = _readNullableInt(b['branch_id'] ?? b['branchId']);

      final aIsBranchSpecific = aBranchId == branchId;
      final bIsBranchSpecific = bBranchId == branchId;

      if (aIsBranchSpecific != bIsBranchSpecific) {
        return aIsBranchSpecific ? -1 : 1;
      }

      final aPriority = _readInt(a['priority']);
      final bPriority = _readInt(b['priority']);

      final priorityCompare = aPriority.compareTo(bPriority);
      if (priorityCompare != 0) {
        return priorityCompare;
      }

      return _readInt(a['id']).compareTo(_readInt(b['id']));
    });

    return result;
  }

  int? _readNullableInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    return int.tryParse(value.toString());
  }

  int _readInt(dynamic value) {
    return _readNullableInt(value) ?? 0;
  }

  // Sepetteki ürünleri backend üzerinde değerlendirir.
  // Otomatik kampanya ve kupon değerlendirmesi aynı endpoint üzerinden yapılır.
  Future<Map<String, dynamic>> evaluateCart({
    required double cartTotal,
    required int branchId,
    required List<Map<String, dynamic>> items,
    String? couponCode,
  }) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/campaigns/evaluate');

    final body = <String, dynamic>{
      'cartTotal': cartTotal,
      'branchId': branchId,
      'items': items,
    };

    if (couponCode != null && couponCode.trim().isNotEmpty) {
      body['couponCode'] = couponCode.trim().toUpperCase();
    }

    final response = await http.post(
      url,
      headers: await _authHeaders(),
      body: jsonEncode(body),
    );

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Kampanya değerlendirilemedi.');
  }

  // Eski kullanımın korunması için mevcut kupon fonksiyonu bırakılmıştır.
  // Sepet ekranında yeni evaluateCart fonksiyonu kullanılmalıdır.
  Future<Map<String, dynamic>> evaluateCoupon({
    required double cartTotal,
    required String couponCode,
  }) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/campaigns/evaluate');

    final response = await http.post(
      url,
      headers: await _authHeaders(),
      body: jsonEncode({
        'cartTotal': cartTotal,
        'couponCode': couponCode.trim().toUpperCase(),
      }),
    );

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Kupon değerlendirilemedi.');
  }

  Future<Map<String, dynamic>> getLoyaltyAccount(int userId) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/loyalty/$userId');

    final response = await http.get(url, headers: await _authHeaders());

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Sadakat bilgileri alınamadı.');
  }

  Future<Map<String, dynamic>> generateRewardQr(
    int userId,
    String rewardType,
  ) async {
    final url = Uri.parse(
      '${ApiConfig.baseUrl}/api/loyalty/qr/generate/$userId',
    );

    final response = await http.post(
      url,
      headers: await _authHeaders(),
      body: jsonEncode({'rewardType': rewardType}),
    );

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Ödül QR kodu oluşturulamadı.');
  }

  Future<List<Map<String, dynamic>>> getMyOrders() async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/orders/my');

    final response = await http.get(url, headers: await _authHeaders());

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.isEmpty) {
        return [];
      }

      final decoded = jsonDecode(response.body);

      if (decoded is List) {
        return decoded.map((item) => Map<String, dynamic>.from(item)).toList();
      }

      if (decoded is Map && decoded['data'] is List) {
        return (decoded['data'] as List)
            .map((item) => Map<String, dynamic>.from(item))
            .toList();
      }

      throw Exception('Sipariş geçmişi beklenen formatta alınamadı.');
    }

    final data = _decodeResponse(response);

    throw _responseException(data, 'Sipariş geçmişi alınamadı.');
  }

  Future<Map<String, dynamic>> cancelOrder(int orderId) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/orders/$orderId/cancel');

    final response = await http.patch(url, headers: await _authHeaders());

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Sipariş iptal edilemedi.');
  }

  Future<Map<String, dynamic>> createOrder({
    required int userId,
    required int branchId,
    required List<Map<String, dynamic>> items,
    String? couponCode,
  }) async {
    final url = Uri.parse('${ApiConfig.baseUrl}/api/orders');

    final body = <String, dynamic>{
      'userId': userId,
      'branchId': branchId,
      'items': items,
    };

    if (couponCode != null && couponCode.trim().isNotEmpty) {
      body['couponCode'] = couponCode.trim().toUpperCase();
    }

    final response = await http.post(
      url,
      headers: await _authHeaders(),
      body: jsonEncode(body),
    );

    final data = _decodeResponse(response);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw _responseException(data, 'Sipariş oluşturulamadı.');
  }
}
